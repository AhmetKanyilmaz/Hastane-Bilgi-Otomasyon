import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createHbysApp } from '../app.js';

interface TestClient {
  cookie: string;
  csrfToken: string;
  request(method: string, urlPath: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<{ status: number; json: any; text: string; headers: Headers }>;
  login(email: string, password: string): Promise<{ status: number; json: any }>;
}

function makeClient(baseUrl: string): TestClient {
  const client: TestClient = {
    cookie: '',
    csrfToken: '',
    async request(method, urlPath, body, extraHeaders = {}) {
      const headers: Record<string, string> = { ...extraHeaders };
      if (client.cookie) headers['Cookie'] = client.cookie;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (client.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method) && !('X-CSRF-Token' in headers)) {
        headers['X-CSRF-Token'] = client.csrfToken;
      }
      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        client.cookie = setCookie.split(';')[0];
      }
      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      return { status: res.status, json, text, headers: res.headers };
    },
    async login(email, password) {
      const r = await client.request('POST', '/api/auth/login', { email, password });
      if (r.status === 200 && r.json?.csrfToken) {
        client.csrfToken = r.json.csrfToken;
      }
      return { status: r.status, json: r.json };
    },
  };
  return client;
}

const TEST_PW = 'TestPass!2026';

test('Backend API Security, RBAC, Record Isolation, Business Logic & Persistence', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hbys-test-'));
  const dbPath = path.join(tmpDir, 'hbys.sqlite');

  let instance = createHbysApp({
    config: { dbPath, disableRateLimit: true, cookieSecure: false },
    seedPassword: TEST_PW,
  });
  let server = instance.app.listen(0);
  let port = (server.address() as AddressInfo).port;
  let baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
    instance.db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await t.test('1. Unauthenticated requests are denied (401) and login sets HttpOnly cookie', async () => {
    const anon = makeClient(baseUrl);
    const r1 = await anon.request('GET', '/api/patients');
    assert.equal(r1.status, 401);
    const r2 = await anon.request('GET', '/api/invoices');
    assert.equal(r2.status, 401);
    const r3 = await anon.request('GET', '/api/admin/users');
    assert.equal(r3.status, 401);

    const loginRes = await anon.request('POST', '/api/auth/login', { email: 'admin@hastane.com', password: TEST_PW });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
  });

  await t.test('2. CSRF protection blocks state-changing calls without valid token', async () => {
    const admin = makeClient(baseUrl);
    assert.equal((await admin.login('admin@hastane.com', TEST_PW)).status, 200);

    const badCsrf = await admin.request(
      'POST',
      '/api/admin/roles',
      { id: 'csrf_test', label: 'CSRF Test', defaultRoute: '/dashboard', permissions: [] },
      { 'X-CSRF-Token': 'invalid-token' }
    );
    assert.equal(badCsrf.status, 403);
  });

  await t.test('3. Record-level isolation & role boundaries (patient, secretary, lab, rad, mali, admin)', async () => {
    const patient = makeClient(baseUrl);
    await patient.login('deniz.ozturk@hastane.com', TEST_PW);
    // Patient sees only own patient record
    const pList = await patient.request('GET', '/api/patients');
    assert.equal(pList.status, 200);
    assert.equal(pList.json.length, 1);
    assert.equal(pList.json[0].id, 'pat_deniz');
    // Patient cannot read another patient's examinations or results
    assert.equal((await patient.request('GET', '/api/patients/pat_kerem/examinations')).status, 403);
    assert.equal((await patient.request('GET', '/api/patients/pat_kerem/results')).status, 403);

    // Mali personel cannot read clinical notes/examinations
    const mali = makeClient(baseUrl);
    await mali.login('mehmet.demir@hastane.com', TEST_PW);
    assert.equal((await mali.request('GET', '/api/patients/pat_deniz/examinations')).status, 403);

    // System admin has no automatic clinical permissions
    const admin = makeClient(baseUrl);
    await admin.login('admin@hastane.com', TEST_PW);
    assert.equal((await admin.request('POST', '/api/examinations', { hastaId: 'pat_deniz', sikayet: 'Test' })).status, 403);
    assert.equal((await admin.request('POST', '/api/lab/results/lres_1/approve', {})).status, 403);

    // Secretary cannot approve lab or radiology results
    const sek = makeClient(baseUrl);
    await sek.login('elif.sahin@hastane.com', TEST_PW);
    assert.equal((await sek.request('POST', '/api/lab/results/lres_1/approve', {})).status, 403);
    assert.equal((await sek.request('POST', '/api/radiology/orders/ord_rad_1/approve', {})).status, 403);

    // Laborant cannot access/approve radiology; radiology tech cannot approve lab
    const lab = makeClient(baseUrl);
    await lab.login('ayse.kaya@hastane.com', TEST_PW);
    assert.equal((await lab.request('POST', '/api/radiology/orders/ord_rad_1/approve', {})).status, 403);

    const rad = makeClient(baseUrl);
    await rad.login('caner.yildiz@hastane.com', TEST_PW);
    assert.equal((await rad.request('POST', '/api/lab/results/lres_1/approve', {})).status, 403);
  });

  await t.test('4. Last active admin protection, inactive user session revocation & live role updates', async () => {
    const admin = makeClient(baseUrl);
    await admin.login('admin@hastane.com', TEST_PW);

    // Cannot deactivate last active admin
    const blockLast = await admin.request('PATCH', '/api/admin/users/usr_admin', { aktif: false });
    assert.equal(blockLast.status, 409);

    // Create a temporary user, log them in, then deactivate them -> existing session must immediately fail (401)
    const created = await admin.request('POST', '/api/admin/users', {
      name: 'Geçici Personel',
      email: 'temp.user@hastane.com',
      password: TEST_PW,
      role: 'sekreter',
      department: 'Hasta Kabul',
    });
    assert.equal(created.status, 201);
    const tempId = created.json.id;

    const tempClient = makeClient(baseUrl);
    assert.equal((await tempClient.login('temp.user@hastane.com', TEST_PW)).status, 200);
    assert.equal((await tempClient.request('GET', '/api/auth/me')).status, 200);

    // Role change reflects immediately on existing session
    assert.equal((await tempClient.request('GET', '/api/stock/items')).status, 403);
    await admin.request('PATCH', `/api/admin/users/${tempId}`, { role: 'sekreter', roles: ['depo_sorumlusu'] });
    assert.equal((await tempClient.request('GET', '/api/stock/items')).status, 200);

    // Deactivate user -> existing session immediately rejected
    await admin.request('PATCH', `/api/admin/users/${tempId}`, { aktif: false });
    assert.equal((await tempClient.request('GET', '/api/auth/me')).status, 401);
  });

  await t.test('5. Appointments: deterministic slots, past-date rejection, double-booking block & cancel reuse', async () => {
    const sek = makeClient(baseUrl);
    await sek.login('elif.sahin@hastane.com', TEST_PW);

    // Past date rejected
    const past = await sek.request('POST', '/api/appointments', {
      hastaId: 'pat_deniz',
      doktorId: 'doc_ahmet',
      tarih: '2020-01-15',
      saat: '10:00',
    });
    assert.equal(past.status, 400);

    // Pick a future Monday (always a working day for doc_ahmet)
    const futureMonday = '2027-01-04';
    const slotsBefore = await sek.request('GET', `/api/appointments/slots?doctorId=doc_ahmet&date=${futureMonday}`);
    assert.equal(slotsBefore.status, 200);
    assert.ok(slotsBefore.json.some((s: any) => s.saat === '10:00' && s.musait === true));

    // Book 10:00
    const booked = await sek.request('POST', '/api/appointments', {
      hastaId: 'pat_deniz',
      doktorId: 'doc_ahmet',
      tarih: futureMonday,
      saat: '10:00',
    });
    assert.equal(booked.status, 201);

    // Double booking same doctor + date + time blocked (409)
    const dup = await sek.request('POST', '/api/appointments', {
      hastaId: 'pat_kerem',
      doktorId: 'doc_ahmet',
      tarih: futureMonday,
      saat: '10:00',
    });
    assert.equal(dup.status, 409);

    // Cancel and verify slot becomes available again
    const cancelled = await sek.request('POST', `/api/appointments/${booked.json.id}/cancel`, { iptalNedeni: 'Test iptal' });
    assert.equal(cancelled.status, 200);

    const rebooked = await sek.request('POST', '/api/appointments', {
      hastaId: 'pat_kerem',
      doktorId: 'doc_ahmet',
      tarih: futureMonday,
      saat: '10:00',
    });
    assert.equal(rebooked.status, 201);
  });

  await t.test('6. Clinical workflow state machine, radiology report requirement, billing kurus & idempotency', async () => {
    const rad = makeClient(baseUrl);
    await rad.login('caner.yildiz@hastane.com', TEST_PW);

    // Cannot approve radiology order without a report
    assert.equal((await rad.request('POST', '/api/radiology/orders/ord_rad_1/approve', {})).status, 400);

    // Invalid state transition blocked
    assert.equal((await rad.request('PATCH', '/api/radiology/orders/ord_rad_1/status', { durum: 'Rapor Tamamlandı' })).status, 409);

    // Enter report then approve
    assert.equal(
      (await rad.request('POST', '/api/radiology/orders/ord_rad_1/report', { bulgular: 'Normal akciğer', sonuc: 'Patoloji yok' })).status,
      201
    );
    assert.equal((await rad.request('POST', '/api/radiology/orders/ord_rad_1/approve', {})).status, 200);

    // Billing checks: negative, zero, overpayment rejected; partial + full payment succeeds; duplicate reference blocked
    const mali = makeClient(baseUrl);
    await mali.login('mehmet.demir@hastane.com', TEST_PW);

    const dupBill = await mali.request('POST', '/api/invoices/billable-action', {
      referenceId: 'rad:ord_rad_1',
      hastaId: 'pat_seda',
      hizmetAdi: 'Akciğer Grafisi',
      kategori: 'Test',
      unitPriceKurus: 22000,
    });
    assert.equal(dupBill.status, 409);

    assert.equal((await mali.request('POST', '/api/invoices/inv_1/payments', { amountKurus: -100, yontem: 'Nakit' })).status, 400);
    assert.equal((await mali.request('POST', '/api/invoices/inv_1/payments', { amountKurus: 0, yontem: 'Nakit' })).status, 400);
    assert.equal((await mali.request('POST', '/api/invoices/inv_1/payments', { amountKurus: 999999, yontem: 'Nakit' })).status, 400);

    // Partial payment on inv_1 (remaining is 15600 kuruş)
    const partial = await mali.request('POST', '/api/invoices/inv_1/payments', { amountKurus: 5600, yontem: 'Nakit' });
    assert.equal(partial.status, 201);
    assert.equal(partial.json.durum, 'Kısmen Ödendi');
    assert.equal(partial.json.kalanKurus, 10000);

    // Final payment
    const full = await mali.request('POST', '/api/invoices/inv_1/payments', { amountKurus: 10000, yontem: 'Kredi Kartı' });
    assert.equal(full.status, 201);
    assert.equal(full.json.durum, 'Ödendi');
    assert.equal(full.json.kalanKurus, 0);
  });

  await t.test('7. Stock negative prevention, HR validations, CSV formula injection & persistence across server restart', async () => {
    const depo = makeClient(baseUrl);
    await depo.login('burak.koc@hastane.com', TEST_PW);

    // Prevent negative stock
    const negStock = await depo.request('POST', '/api/stock/movements', {
      stokKalemiId: 'stk_2',
      hareketTipi: 'Çıkış',
      miktar: 9999,
    });
    assert.equal(negStock.status, 409);

    // Idempotent stock entry
    const mov1 = await depo.request(
      'POST',
      '/api/stock/movements',
      { stokKalemiId: 'stk_2', hareketTipi: 'Giriş', miktar: 10 },
      { 'X-Idempotency-Key': 'mov-idem-1' }
    );
    assert.equal(mov1.status, 201);
    assert.equal(mov1.json.yeniMiktar, 25);

    const movDup = await depo.request(
      'POST',
      '/api/stock/movements',
      { stokKalemiId: 'stk_2', hareketTipi: 'Giriş', miktar: 10 },
      { 'X-Idempotency-Key': 'mov-idem-1' }
    );
    assert.equal(movDup.status, 409);

    // HR: duplicate sicil, endDate < startDate, shift overlap, CSV formula neutralization
    const ik = makeClient(baseUrl);
    await ik.login('gamze.celik@hastane.com', TEST_PW);
    const dupSicil = await ik.request('POST', '/api/hr/employees', {
      sicilNo: 'HB001',
      ad: 'Test',
      soyad: 'Kişi',
      email: 'unique@hastane.test',
      telefon: '0530 000 0000',
      pozisyon: 'Hemşire',
      departman: 'Poliklinik',
    });
    assert.equal(dupSicil.status, 409);

    const badLeave = await ik.request('POST', '/api/hr/leaves', {
      personelId: 'emp_1',
      baslangicTarihi: '2026-08-10',
      bitisTarihi: '2026-08-05',
    });
    assert.equal(badLeave.status, 400);

    // Create employee with formula-injection payload in name, verify CSV neutralizes it
    const formulaEmp = await ik.request('POST', '/api/hr/employees', {
      sicilNo: 'HB999',
      ad: '=CMD|calc',
      soyad: 'Formula',
      email: 'formula@hastane.test',
      telefon: '0530 000 0001',
      pozisyon: 'Test',
      departman: 'Test',
    });
    assert.equal(formulaEmp.status, 201);

    const admin = makeClient(baseUrl);
    await admin.login('admin@hastane.com', TEST_PW);
    const csvRes = await admin.request('GET', '/api/reports/export.csv?domain=ik');
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.text.includes("'=CMD|calc Formula"));

    // Restart server against same SQLite file and verify data persisted
    server.close();
    instance.db.close();
    instance = createHbysApp({
      config: { dbPath, disableRateLimit: true, cookieSecure: false },
      seedPassword: TEST_PW,
    });
    server = instance.app.listen(0);
    port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    const admin2 = makeClient(baseUrl);
    await admin2.login('admin@hastane.com', TEST_PW);
    const empsAfterRestart = await admin2.request('GET', '/api/hr/employees');
    assert.equal(empsAfterRestart.status, 200);
    assert.ok(empsAfterRestart.json.some((e: any) => e.sicilNo === 'HB999'));
  });
});
