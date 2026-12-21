import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createHbysApp } from '../app.js';
import { loadConfig } from '../config.js';
import { HbysDatabase } from '../db/database.js';
import { bootstrapAdminUser, seedBaseCatalog } from '../db/seed.js';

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
    enableDemoSeed: true,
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
      enableDemoSeed: true,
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

  await t.test('8. Production security invariants: no demo seed, no dev passwords, no rate-limit bypass, localhost default', async () => {
    const prodDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hbys-prod-test-'));
    const prodDbPath = path.join(prodDir, 'prod.sqlite');
    const dynamicTestSecret = 'test-only-' + Math.random().toString(36).slice(2) + '-' + Date.now() + '-secret-value';

    try {
      // Default host binds to 127.0.0.1
      const devCfg = loadConfig({ NODE_ENV: 'development' });
      assert.equal(devCfg.host, '127.0.0.1');
      assert.equal(devCfg.enableDemoSeed, false);

      // Production rejects ENABLE_DEMO_SEED=true
      assert.throws(
        () =>
          loadConfig({
            NODE_ENV: 'production',
            SESSION_SECRET: dynamicTestSecret,
            ENABLE_DEMO_SEED: 'true',
          }),
        /ENABLE_DEMO_SEED/i
      );

      // Production rejects DISABLE_RATE_LIMIT=1
      assert.throws(
        () =>
          loadConfig({
            NODE_ENV: 'production',
            SESSION_SECRET: dynamicTestSecret,
            DISABLE_RATE_LIMIT: '1',
          }),
        /Rate limiting/i
      );

      // createHbysApp rejects enableDemoSeed or disableRateLimit in production
      assert.throws(
        () =>
          createHbysApp({
            config: {
              isProduction: true,
              dbPath: prodDbPath,
              sessionSecret: dynamicTestSecret,
              cookieSecure: true,
            },
            enableDemoSeed: true,
          }),
        /Demo seed/i
      );

      assert.throws(
        () =>
          createHbysApp({
            config: {
              isProduction: true,
              dbPath: prodDbPath,
              sessionSecret: dynamicTestSecret,
              disableRateLimit: true,
              cookieSecure: true,
            },
          }),
        /Rate limiting/i
      );

      // Clean production boot creates 0 demo users
      const prodApp = createHbysApp({
        config: {
          isProduction: true,
          dbPath: prodDbPath,
          sessionSecret: dynamicTestSecret,
          cookieSecure: true,
          disableRateLimit: false,
          enableDemoSeed: false,
        },
      });
      const userCount = Number(
        (prodApp.db.db.prepare('SELECT COUNT(*) as c FROM users').get() as Record<string, unknown>)['c']
      );
      assert.equal(userCount, 0);
      prodApp.db.close();

      // bootstrapAdminUser rejects known dev passwords and short passwords
      const bootDb = new HbysDatabase(prodDbPath);
      seedBaseCatalog(bootDb);
      assert.throws(
        () => bootstrapAdminUser(bootDb, { name: 'Root', email: 'root@hastane.local', password: 'HbysDemo!2026' }),
        /yasak|dev|demo|varsayılan/i
      );
      assert.throws(
        () => bootstrapAdminUser(bootDb, { name: 'Root', email: 'root@hastane.local', password: 'short' }),
        /12/
      );
      const bootstrapped = bootstrapAdminUser(bootDb, {
        email: 'root@hastane.local',
        password: 'VeryStrong!ProdAdmin#2026',
        name: 'Kurulum Yöneticisi',
      });
      assert.equal(bootstrapped.email, 'root@hastane.local');
      assert.ok(bootstrapped.id.startsWith('usr_'));
      bootDb.close();
    } finally {
      fs.rmSync(prodDir, { recursive: true, force: true });
    }
  });

  await t.test('9. Multi-doctor, multi-patient, unlinked-doctor & nurse record-level isolation + field minimization', async () => {
    // Create a dedicated patient assigned ONLY to Doctor B (doc_fatma) so earlier tests cannot assign them to Doctor A
    const sek = makeClient(baseUrl);
    assert.equal((await sek.login('elif.sahin@hastane.com', TEST_PW)).status, 200);

    const patBCreate = await sek.request('POST', '/api/patients', {
      tcKimlik: '55566677760',
      ad: 'İzole',
      soyad: 'HastaB',
      dogumTarihi: '1991-04-12',
      cinsiyet: 'Kadın',
      telefon: '0532 555 6677',
      email: 'izole.hastab@ornek.test',
    });
    assert.equal(patBCreate.status, 201);
    const patBId = patBCreate.json.id as string;

    const apptB = await sek.request('POST', '/api/appointments', {
      hastaId: patBId,
      doktorId: 'doc_fatma',
      tarih: '2027-01-05',
      saat: '10:00',
    });
    assert.equal(apptB.status, 201);

    const drAhmet = makeClient(baseUrl);
    assert.equal((await drAhmet.login('dr.ahmet@hastane.com', TEST_PW)).status, 200);

    const drFatma = makeClient(baseUrl);
    assert.equal((await drFatma.login('dr.fatma@hastane.com', TEST_PW)).status, 200);

    // Doctor A sees only assigned patients (pat_deniz, pat_seda) and NOT Doctor B's dedicated patient
    const ahmetPatients = await drAhmet.request('GET', '/api/patients');
    assert.equal(ahmetPatients.status, 200);
    const ahmetIds = ahmetPatients.json.map((p: any) => p.id);
    assert.ok(ahmetIds.includes('pat_deniz'));
    assert.ok(!ahmetIds.includes(patBId));

    // Doctor B sees patBId and NOT pat_deniz
    const fatmaPatients = await drFatma.request('GET', '/api/patients');
    assert.equal(fatmaPatients.status, 200);
    const fatmaIds = fatmaPatients.json.map((p: any) => p.id);
    assert.ok(fatmaIds.includes(patBId));
    assert.ok(!fatmaIds.includes('pat_deniz'));

    // Cross-doctor direct GET, PATCH, examinations, results all return 403
    assert.equal((await drAhmet.request('GET', `/api/patients/${patBId}`)).status, 403);
    assert.equal((await drAhmet.request('PATCH', `/api/patients/${patBId}`, { telefon: '0530 111 2233' })).status, 403);
    assert.equal((await drAhmet.request('GET', `/api/patients/${patBId}/examinations`)).status, 403);
    assert.equal((await drAhmet.request('GET', `/api/patients/${patBId}/results`)).status, 403);
    assert.equal((await drFatma.request('GET', '/api/patients/pat_deniz')).status, 403);

    // Unlinked doctor (role=doktor, no doctors table match) gets empty patient list and 403 on direct access
    const admin = makeClient(baseUrl);
    assert.equal((await admin.login('admin@hastane.com', TEST_PW)).status, 200);
    const unlinkedCreate = await admin.request('POST', '/api/admin/users', {
      name: 'Bağlantısız Doktor',
      email: 'unlinked.dr@hastane.com',
      password: TEST_PW,
      role: 'doktor',
      department: 'Dahiliye',
    });
    assert.equal(unlinkedCreate.status, 201);

    const unlinkedDr = makeClient(baseUrl);
    assert.equal((await unlinkedDr.login('unlinked.dr@hastane.com', TEST_PW)).status, 200);
    const unlinkedList = await unlinkedDr.request('GET', '/api/patients');
    assert.equal(unlinkedList.status, 200);
    assert.equal(unlinkedList.json.length, 0);
    assert.equal((await unlinkedDr.request('GET', '/api/patients/pat_deniz')).status, 403);
    assert.equal((await unlinkedDr.request('GET', '/api/lab/orders')).status, 403);
    assert.equal((await unlinkedDr.request('GET', '/api/radiology/orders')).status, 403);

    // Nurse (has istem:create, NOT lab:process / radyoloji:process) cannot read lab/radiology queues
    const nurse = makeClient(baseUrl);
    assert.equal((await nurse.login('zeynep.arslan@hastane.com', TEST_PW)).status, 200);
    assert.equal((await nurse.request('GET', '/api/lab/orders')).status, 403);
    assert.equal((await nurse.request('GET', '/api/radiology/orders')).status, 403);

    // Secretary gets field-minimized patient data (no clinical notes/allergies/chronic conditions)
    const sekPat = await sek.request('GET', '/api/patients/pat_deniz');
    assert.equal(sekPat.status, 200);
    assert.equal(sekPat.json.notlar, undefined);
    assert.equal(sekPat.json.alerjiler, undefined);
    assert.equal(sekPat.json.kronikHastaliklar, undefined);

    // Unapproved lab result is hidden from Doctor A until approved by lab staff
    // Create a fresh lab order by Doctor A for pat_deniz and verify unapproved result is redacted until lab approves
    const newLabOrder = await drAhmet.request('POST', '/api/orders', {
      hastaId: 'pat_deniz',
      tip: 'Laboratuvar',
      kategori: 'Biyokimya',
      testAdi: 'Glukoz İzolasyon Testi',
    });
    assert.equal(newLabOrder.status, 201);
    const freshOrderId = newLabOrder.json.id as string;

    const lab = makeClient(baseUrl);
    assert.equal((await lab.login('ayse.kaya@hastane.com', TEST_PW)).status, 200);
    const labEntry = await lab.request('POST', `/api/lab/orders/${freshOrderId}/result`, {
      sonuclar: [{ parametre: 'Glukoz', deger: '95', birim: 'mg/dL', referansAralik: '70-100', durum: 'Normal' }],
      doktorYorumu: 'Taslak sonuç',
    });
    assert.equal(labEntry.status, 201);

    const drAhmetLabBefore = await drAhmet.request('GET', '/api/lab/orders');
    assert.equal(drAhmetLabBefore.status, 200);
    const ordBefore = drAhmetLabBefore.json.find((o: any) => o.id === freshOrderId);
    assert.ok(ordBefore);
    assert.equal(ordBefore.sonuclar.length, 0);

    // Doctor B does not even see Doctor A's lab order
    const drFatmaLab = await drFatma.request('GET', '/api/lab/orders');
    assert.equal(drFatmaLab.status, 200);
    assert.equal(drFatmaLab.json.some((o: any) => o.id === freshOrderId), false);

    // After lab approval, Doctor A can see the approved result
    assert.equal((await lab.request('POST', `/api/lab/results/${labEntry.json.id}/approve`, {})).status, 200);
    const drAhmetLabAfter = await drAhmet.request('GET', '/api/lab/orders');
    assert.equal(drAhmetLabAfter.status, 200);
    const ordAfter = drAhmetLabAfter.json.find((o: any) => o.id === freshOrderId);
    assert.ok(ordAfter);
    assert.equal(ordAfter.sonuclar.length, 1);
  });

  await t.test('10. Admin user creation requires strong non-demo password and reset-password revokes sessions', async () => {
    const admin = makeClient(baseUrl);
    assert.equal((await admin.login('admin@hastane.com', TEST_PW)).status, 200);

    // Reject missing password
    const noPw = await admin.request('POST', '/api/admin/users', {
      name: 'Parolasız Kullanıcı',
      email: 'nopw@hastane.com',
      role: 'sekreter',
      department: 'Hasta Kabul',
    });
    assert.equal(noPw.status, 400);

    // Reject short password (< 12 chars)
    const shortPw = await admin.request('POST', '/api/admin/users', {
      name: 'Kısa Parolalı',
      email: 'shortpw@hastane.com',
      password: 'Short!2026',
      role: 'sekreter',
      department: 'Hasta Kabul',
    });
    assert.equal(shortPw.status, 400);

    // Reject known demo/default password
    const demoPw = await admin.request('POST', '/api/admin/users', {
      name: 'Demo Parolalı',
      email: 'demopw@hastane.com',
      password: 'HbysDemo!2026',
      role: 'sekreter',
      department: 'Hasta Kabul',
    });
    assert.equal(demoPw.status, 400);

    // Create with strong >=12 char password
    const initialStrongPw = 'InitialStrong!Pass#2026';
    const created = await admin.request('POST', '/api/admin/users', {
      name: 'Güçlü Parolalı',
      email: 'strongpw@hastane.com',
      password: initialStrongPw,
      role: 'sekreter',
      department: 'Hasta Kabul',
    });
    assert.equal(created.status, 201);
    const uid = created.json.id as string;

    // User logs in with initial strong password
    const userClient = makeClient(baseUrl);
    assert.equal((await userClient.login('strongpw@hastane.com', initialStrongPw)).status, 200);
    assert.equal((await userClient.request('GET', '/api/auth/me')).status, 200);

    // Admin resets password -> rejects weak password, accepts strong password & revokes existing session
    assert.equal((await admin.request('POST', `/api/admin/users/${uid}/reset-password`, { newPassword: '123456' })).status, 400);
    const resetStrongPw = 'RotatedStrong!Pass#2026';
    const resetRes = await admin.request('POST', `/api/admin/users/${uid}/reset-password`, {
      newPassword: resetStrongPw,
    });
    assert.equal(resetRes.status, 200);

    // Old session is revoked (401); old password rejected (401); new password works (200)
    assert.equal((await userClient.request('GET', '/api/auth/me')).status, 401);
    assert.equal((await userClient.login('strongpw@hastane.com', initialStrongPw)).status, 401);
    assert.equal((await userClient.login('strongpw@hastane.com', resetStrongPw)).status, 200);
  });
});
