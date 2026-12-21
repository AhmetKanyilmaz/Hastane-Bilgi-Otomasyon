import { Router } from 'express';
import { HbysDatabase, generateId } from '../db/database.js';
import { AuthContext, recordAudit, requireAuth, requirePermission } from '../middleware/security.js';
import {
  LAB_STATE_TRANSITIONS,
  RAD_STATE_TRANSITIONS,
  calculateInsuranceSplit,
  getTurkishDayName,
  isIsoDateValid,
  maskTcKimlik,
  minutesToTime,
  nowIstanbulMinutes,
  timeToMinutes,
  todayIstanbulIso,
  validateTcKimlik,
} from '../utils/domain-helpers.js';

function isPatientOnlyUser(auth: AuthContext): boolean {
  return auth.roles.includes('hasta') && !auth.permissions.includes('hasta:read');
}

function hasBroadReceptionAccess(auth: AuthContext): boolean {
  return auth.roles.includes('sekreter') || auth.roles.includes('hemsire');
}

function isDoctorScopedUser(auth: AuthContext): boolean {
  return auth.roles.includes('doktor') && !hasBroadReceptionAccess(auth);
}

function canReadClinicalNotes(auth: AuthContext): boolean {
  return (
    isPatientOnlyUser(auth) ||
    auth.permissions.includes('muayene:write') ||
    auth.roles.includes('hemsire')
  );
}

/**
 * Strict record-level patient access check:
 * - Patient role: ONLY own patientId
 * - Doctor role (without reception role): MUST have a linked doctorId AND patient must be assigned to that doctor
 *   (a doctor account without a doctorId link NEVER gets broad access)
 * - Reception / Nurse (sekreter / hemsire) with hasta:read: allowed
 * - All others (admin, mali, lab, rad, ik, depo): denied
 */
function canAccessPatientRecord(hbysDb: HbysDatabase, auth: AuthContext, patientId: string): boolean {
  if (isPatientOnlyUser(auth)) {
    return Boolean(auth.patientId && auth.patientId === patientId);
  }
  if (!auth.permissions.includes('hasta:read')) {
    return false;
  }
  if (isDoctorScopedUser(auth)) {
    if (!auth.doctorId) {
      return false;
    }
    const assigned = hbysDb.db
      .prepare(
        `SELECT 1 FROM appointments WHERE patient_id = ? AND doctor_id = ?
         UNION SELECT 1 FROM examinations WHERE patient_id = ? AND doctor_id = ?
         UNION SELECT 1 FROM clinical_orders WHERE patient_id = ? AND doctor_id = ?
         LIMIT 1`
      )
      .get(patientId, auth.doctorId, patientId, auth.doctorId, patientId, auth.doctorId);
    return Boolean(assigned);
  }
  if (hasBroadReceptionAccess(auth)) {
    return true;
  }
  return false;
}

function serializePatientRow(p: Record<string, unknown>, includeClinicalFields: boolean): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: String(p['id']),
    tcKimlikMasked: maskTcKimlik(String(p['tc_kimlik'])),
    ad: String(p['first_name']),
    soyad: String(p['last_name']),
    dogumTarihi: String(p['birth_date']),
    cinsiyet: String(p['gender']),
    telefon: String(p['phone']),
    email: p['email'] ? String(p['email']) : '',
    adres: p['address'] ? String(p['address']) : '',
    kanGrubu: p['blood_type'] ? String(p['blood_type']) : '',
    sigortaTipi: String(p['insurance_type']),
    sigortaSirketi: p['insurance_company'] ? String(p['insurance_company']) : undefined,
    sigortaNo: p['insurance_no'] ? String(p['insurance_no']) : undefined,
    aktif: Number(p['aktif']) === 1,
    kayitTarihi: String(p['created_at']),
  };

  // Field-level data minimization: omit clinical notes/allergies/chronic conditions for non-clinical roles
  if (includeClinicalFields) {
    base['alerjiler'] = JSON.parse(String(p['allergies_json'] || '[]'));
    base['kronikHastaliklar'] = JSON.parse(String(p['chronic_conditions_json'] || '[]'));
    base['notlar'] = p['notes'] ? String(p['notes']) : '';
  }
  return base;
}

export function addBillableInvoiceItemTx(
  hbysDb: HbysDatabase,
  params: {
    referenceId: string;
    patientId: string;
    serviceCode: string;
    description: string;
    category: 'Muayene' | 'Test' | 'İlaç' | 'Ameliyat' | 'Diğer';
    unitPriceKurus: number;
    quantity?: number;
  }
): { invoiceId: string; created: boolean } {
  const existingRef = hbysDb.db
    .prepare('SELECT invoice_id FROM invoice_items WHERE reference_id = ?')
    .get(params.referenceId);
  if (existingRef) {
    return { invoiceId: String(existingRef['invoice_id']), created: false };
  }

  const patient = hbysDb.db
    .prepare('SELECT id, insurance_type FROM patients WHERE id = ?')
    .get(params.patientId);
  if (!patient) {
    throw Object.assign(new Error('Faturalandırma için geçersiz hasta ID.'), { statusCode: 400 });
  }

  const qty = Math.max(1, Math.round(params.quantity ?? 1));
  const unitKurus = Math.max(0, Math.round(params.unitPriceKurus));
  const lineTotalKurus = qty * unitKurus;
  const now = new Date().toISOString();

  const invoice = hbysDb.db
    .prepare("SELECT * FROM invoices WHERE patient_id = ? AND status = 'Bekliyor' ORDER BY issued_at DESC LIMIT 1")
    .get(params.patientId);

  let invoiceId: string;
  if (!invoice) {
    invoiceId = generateId('inv');
    const year = new Date().getFullYear();
    const countRow = hbysDb.db.prepare('SELECT COUNT(*) as cnt FROM invoices').get();
    const seq = Number(countRow?.['cnt'] ?? 0) + 1;
    const invoiceNo = `FTR-${year}-${String(seq).padStart(4, '0')}-${invoiceId.slice(-4).toUpperCase()}`;
    const insType = String(patient['insurance_type']) as 'SGK' | 'Özel' | 'Yok';
    const split = calculateInsuranceSplit(lineTotalKurus, insType);

    hbysDb.db
      .prepare(
        `INSERT INTO invoices (id, invoice_no, patient_id, status, total_kurus, insurance_type, insurance_rate, insurance_share_kurus, patient_share_kurus, paid_kurus, remaining_kurus, issued_at, updated_at)
         VALUES (?, ?, ?, 'Bekliyor', ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(
        invoiceId,
        invoiceNo,
        params.patientId,
        lineTotalKurus,
        insType,
        split.rate,
        split.insuranceShareKurus,
        split.patientShareKurus,
        split.patientShareKurus,
        now,
        now
      );
  } else {
    invoiceId = String(invoice['id']);
    const newTotal = Number(invoice['total_kurus']) + lineTotalKurus;
    const insType = String(invoice['insurance_type']) as 'SGK' | 'Özel' | 'Yok';
    const split = calculateInsuranceSplit(newTotal, insType, Number(invoice['insurance_rate']));
    const paid = Number(invoice['paid_kurus']);
    const remaining = Math.max(0, split.patientShareKurus - paid);

    hbysDb.db
      .prepare(
        `UPDATE invoices
         SET total_kurus = ?, insurance_share_kurus = ?, patient_share_kurus = ?, remaining_kurus = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(newTotal, split.insuranceShareKurus, split.patientShareKurus, remaining, now, invoiceId);
  }

  hbysDb.db
    .prepare(
      `INSERT INTO invoice_items (id, invoice_id, reference_id, service_code, description, category, quantity, unit_price_kurus, total_kurus, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      generateId('invit'),
      invoiceId,
      params.referenceId,
      params.serviceCode,
      params.description,
      params.category,
      qty,
      unitKurus,
      lineTotalKurus,
      now
    );

  return { invoiceId, created: true };
}

export function createClinicalRouter(hbysDb: HbysDatabase): Router {
  const router = Router();

  // --- Patients ---

  router.get('/patients', requireAuth, (req, res) => {
    const auth = req.auth!;
    let rows: Record<string, unknown>[];

    if (isPatientOnlyUser(auth)) {
      if (!auth.patientId) {
        res.json([]);
        return;
      }
      rows = hbysDb.db.prepare('SELECT * FROM patients WHERE id = ?').all(auth.patientId);
    } else if (auth.permissions.includes('hasta:read')) {
      if (isDoctorScopedUser(auth)) {
        if (!auth.doctorId) {
          res.json([]);
          return;
        }
        rows = hbysDb.db
          .prepare(
            `SELECT DISTINCT p.* FROM patients p
             WHERE p.id IN (
               SELECT patient_id FROM appointments WHERE doctor_id = ?
               UNION SELECT patient_id FROM examinations WHERE doctor_id = ?
               UNION SELECT patient_id FROM clinical_orders WHERE doctor_id = ?
             )
             ORDER BY p.created_at DESC`
          )
          .all(auth.doctorId, auth.doctorId, auth.doctorId);
      } else if (hasBroadReceptionAccess(auth)) {
        rows = hbysDb.db.prepare('SELECT * FROM patients ORDER BY created_at DESC').all();
      } else {
        res.status(403).json({ error: 'Hasta kayıtlarına erişim yetkiniz bulunmamaktadır.' });
        return;
      }
    } else {
      res.status(403).json({ error: 'Hasta kayıtlarına erişim yetkiniz bulunmamaktadır.' });
      return;
    }

    const includeClinical = canReadClinicalNotes(auth);
    res.json(rows.map((p) => serializePatientRow(p, includeClinical)));
  });

  router.get('/patients/:id', requireAuth, (req, res) => {
    const auth = req.auth!;
    const id = String(req.params['id']);
    if (!canAccessPatientRecord(hbysDb, auth, id)) {
      res.status(403).json({ error: 'Bu hasta kaydına erişim yetkiniz bulunmamaktadır.' });
      return;
    }
    const row = hbysDb.db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    if (!row) {
      res.status(404).json({ error: 'Hasta bulunamadı.' });
      return;
    }
    res.json(serializePatientRow(row, canReadClinicalNotes(auth)));
  });

  router.post('/patients', requirePermission('hasta:write'), (req, res) => {
    const auth = req.auth!;
    if (isDoctorScopedUser(auth) && !auth.doctorId) {
      res.status(403).json({ error: 'Doktor profili eşleşmeden hasta kaydı oluşturulamaz.' });
      return;
    }

    const tcKimlik = String(req.body?.tcKimlik || '').trim();
    const ad = String(req.body?.ad || '').trim();
    const soyad = String(req.body?.soyad || '').trim();
    const dogumTarihi = String(req.body?.dogumTarihi || '').slice(0, 10);
    const cinsiyet = String(req.body?.cinsiyet || '');
    const telefon = String(req.body?.telefon || '').trim();
    const sigortaTipi = (req.body?.sigortaTipi || 'SGK') as 'SGK' | 'Özel' | 'Yok';

    if (!validateTcKimlik(tcKimlik)) {
      res.status(400).json({ error: 'Geçerli bir 11 haneli TC Kimlik numarası giriniz.' });
      return;
    }
    if (!ad || !soyad || !telefon || !isIsoDateValid(dogumTarihi) || !['Erkek', 'Kadın'].includes(cinsiyet)) {
      res.status(400).json({ error: 'Ad, soyad, doğum tarihi, cinsiyet ve telefon zorunludur.' });
      return;
    }
    if (!['SGK', 'Özel', 'Yok'].includes(sigortaTipi)) {
      res.status(400).json({ error: 'Geçersiz sigorta tipi.' });
      return;
    }

    const dup = hbysDb.db.prepare('SELECT id FROM patients WHERE tc_kimlik = ?').get(tcKimlik);
    if (dup) {
      res.status(409).json({ error: 'Bu TC Kimlik numarası ile kayıtlı hasta zaten mevcut.' });
      return;
    }

    const id = generateId('pat');
    const now = new Date().toISOString();
    hbysDb.db
      .prepare(
        `INSERT INTO patients (id, tc_kimlik, first_name, last_name, birth_date, gender, phone, email, address, blood_type, insurance_type, insurance_company, insurance_no, allergies_json, chronic_conditions_json, notes, aktif, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(
        id,
        tcKimlik,
        ad,
        soyad,
        dogumTarihi,
        cinsiyet,
        telefon,
        req.body?.email ? String(req.body.email).trim() : null,
        req.body?.adres ? String(req.body.adres).trim() : null,
        req.body?.kanGrubu ? String(req.body.kanGrubu).trim() : null,
        sigortaTipi,
        req.body?.sigortaSirketi ? String(req.body.sigortaSirketi).trim() : null,
        req.body?.sigortaNo ? String(req.body.sigortaNo).trim() : null,
        JSON.stringify(Array.isArray(req.body?.alerjiler) ? req.body.alerjiler : []),
        JSON.stringify(Array.isArray(req.body?.kronikHastaliklar) ? req.body.kronikHastaliklar : []),
        canReadClinicalNotes(auth) && req.body?.notlar ? String(req.body.notlar).trim() : null,
        now,
        now
      );

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'PATIENT_CREATED',
      entityType: 'patient',
      entityId: id,
      status: 'Başarılı',
    });

    res.status(201).json({
      id,
      tcKimlikMasked: maskTcKimlik(tcKimlik),
      ad,
      soyad,
      dogumTarihi,
      cinsiyet,
      telefon,
      sigortaTipi,
      aktif: true,
      kayitTarihi: now,
    });
  });

  router.patch('/patients/:id', requirePermission('hasta:write'), (req, res) => {
    const auth = req.auth!;
    const id = String(req.params['id']);

    // Enforce record-level authorization on PATCH as well as GET!
    if (!canAccessPatientRecord(hbysDb, auth, id)) {
      recordAudit(hbysDb, {
        actorUserId: auth.userId,
        actorName: auth.name,
        action: 'PATIENT_UPDATE_DENIED',
        entityType: 'patient',
        entityId: id,
        status: 'Engellendi',
      });
      res.status(403).json({ error: 'Bu hasta kaydını güncelleme yetkiniz bulunmamaktadır.' });
      return;
    }

    const existing = hbysDb.db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Hasta bulunamadı.' });
      return;
    }

    const ad = req.body?.ad ? String(req.body.ad).trim() : String(existing['first_name']);
    const soyad = req.body?.soyad ? String(req.body.soyad).trim() : String(existing['last_name']);
    const telefon = req.body?.telefon ? String(req.body.telefon).trim() : String(existing['phone']);
    const email = req.body?.email !== undefined ? String(req.body.email).trim() : (existing['email'] as string | null);
    const adres = req.body?.adres !== undefined ? String(req.body.adres).trim() : (existing['address'] as string | null);
    const aktif = req.body?.aktif !== undefined ? (req.body.aktif ? 1 : 0) : Number(existing['aktif']);
    const now = new Date().toISOString();

    hbysDb.db
      .prepare('UPDATE patients SET first_name = ?, last_name = ?, phone = ?, email = ?, address = ?, aktif = ?, updated_at = ? WHERE id = ?')
      .run(ad, soyad, telefon, email, adres, aktif, now, id);

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'PATIENT_UPDATED',
      entityType: 'patient',
      entityId: id,
      status: 'Başarılı',
    });

    res.json({ id, ad, soyad, telefon, email, adres, aktif: aktif === 1 });
  });

  // --- Departments & Doctors ---

  router.get('/departments', requireAuth, (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM departments WHERE aktif = 1 ORDER BY name ASC').all();
    res.json(rows);
  });

  router.get('/doctors', requireAuth, (req, res) => {
    const deptId = req.query['departmentId'] ? String(req.query['departmentId']) : null;
    const rows = deptId
      ? hbysDb.db
          .prepare(
            `SELECT d.*, dep.name as department_name FROM doctors d
             JOIN departments dep ON dep.id = d.department_id
             WHERE d.aktif = 1 AND d.department_id = ? ORDER BY d.last_name ASC`
          )
          .all(deptId)
      : hbysDb.db
          .prepare(
            `SELECT d.*, dep.name as department_name FROM doctors d
             JOIN departments dep ON dep.id = d.department_id
             WHERE d.aktif = 1 ORDER BY d.last_name ASC`
          )
          .all();

    res.json(
      rows.map((d) => ({
        id: String(d['id']),
        userId: d['user_id'] ? String(d['user_id']) : null,
        departmentId: String(d['department_id']),
        departmentName: String(d['department_name']),
        unvan: String(d['title']),
        ad: String(d['first_name']),
        soyad: String(d['last_name']),
        uzmanlik: String(d['specialization']),
        email: String(d['email']),
        telefon: String(d['phone'] || ''),
        calismaSaatleri: JSON.parse(String(d['working_hours_json'] || '[]')),
      }))
    );
  });

  // --- Deterministic Appointment Slots ---

  router.get('/appointments/slots', requirePermission('randevu:manage'), (req, res) => {
    const doctorId = String(req.query['doctorId'] || '').trim();
    const dateIso = String(req.query['date'] || '').trim();

    if (!doctorId || !isIsoDateValid(dateIso)) {
      res.status(400).json({ error: 'Geçerli doktor ID ve tarih (YYYY-MM-DD) zorunludur.' });
      return;
    }

    const today = todayIstanbulIso();
    if (dateIso < today) {
      res.json([]);
      return;
    }

    const doc = hbysDb.db
      .prepare('SELECT id, title, first_name, last_name, department_id, working_hours_json FROM doctors WHERE id = ? AND aktif = 1')
      .get(doctorId);
    if (!doc) {
      res.status(404).json({ error: 'Doktor bulunamadı.' });
      return;
    }

    const dayName = getTurkishDayName(dateIso);
    const workingHours = JSON.parse(String(doc['working_hours_json'] || '[]')) as Array<{
      gun: string;
      baslangic: string;
      bitis: string;
      aktif: boolean;
    }>;
    const schedule = workingHours.find((w) => w.gun === dayName && w.aktif);
    if (!schedule) {
      res.json([]);
      return;
    }

    const bookedRows = hbysDb.db
      .prepare("SELECT appointment_time FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND status != 'İptal'")
      .all(doctorId, dateIso);
    const bookedSet = new Set(bookedRows.map((r) => String(r['appointment_time'])));

    const startMin = timeToMinutes(schedule.baslangic);
    const endMin = timeToMinutes(schedule.bitis);
    const nowMin = dateIso === today ? nowIstanbulMinutes() : -1;

    const slots: Array<{ tarih: string; saat: string; doktorId: string; doktorAdi: string; musait: boolean }> = [];
    for (let t = startMin; t < endMin; t += 30) {
      const hhmm = minutesToTime(t);
      const isPastToday = dateIso === today && t <= nowMin;
      slots.push({
        tarih: dateIso,
        saat: hhmm,
        doktorId: doctorId,
        doktorAdi: `${String(doc['title'])} ${String(doc['first_name'])} ${String(doc['last_name'])}`,
        musait: !bookedSet.has(hhmm) && !isPastToday,
      });
    }

    res.json(slots);
  });

  // --- Appointments ---

  router.get('/appointments', requirePermission('randevu:manage'), (req, res) => {
    const auth = req.auth!;
    let sql = `
      SELECT a.*, p.first_name as p_first, p.last_name as p_last, p.tc_kimlik as p_tc,
             d.title as d_title, d.first_name as d_first, d.last_name as d_last,
             dep.name as dep_name
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN departments dep ON dep.id = a.department_id
    `;
    const params: unknown[] = [];

    if (isPatientOnlyUser(auth)) {
      if (!auth.patientId) {
        res.json([]);
        return;
      }
      sql += ' WHERE a.patient_id = ?';
      params.push(auth.patientId);
    } else if (isDoctorScopedUser(auth)) {
      if (!auth.doctorId) {
        res.json([]);
        return;
      }
      sql += ' WHERE a.doctor_id = ?';
      params.push(auth.doctorId);
    } else if (!hasBroadReceptionAccess(auth)) {
      res.status(403).json({ error: 'Randevu listesine erişim yetkiniz yok.' });
      return;
    }
    sql += ' ORDER BY a.appointment_date DESC, a.appointment_time ASC';

    const rows = hbysDb.db.prepare(sql).all(...params);
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        hastaId: String(r['patient_id']),
        hastaAdi: `${String(r['p_first'])} ${String(r['p_last'])}`,
        hastaTcMasked: maskTcKimlik(String(r['p_tc'])),
        doktorId: String(r['doctor_id']),
        doktorAdi: `${String(r['d_title'])} ${String(r['d_first'])} ${String(r['d_last'])}`,
        departmanId: String(r['department_id']),
        departmanAdi: String(r['dep_name']),
        tarih: String(r['appointment_date']),
        saat: String(r['appointment_time']),
        durum: String(r['status']),
        tip: String(r['appointment_type']),
        oncelik: String(r['priority']),
        sikayet: r['complaint'] ? String(r['complaint']) : undefined,
        notlar: r['notes'] ? String(r['notes']) : undefined,
      }))
    );
  });

  router.post('/appointments', requirePermission('randevu:manage'), (req, res) => {
    const auth = req.auth!;
    let patientId = String(req.body?.hastaId || '').trim();
    if (isPatientOnlyUser(auth)) {
      if (!auth.patientId) {
        res.status(403).json({ error: 'Hasta hesabınızla ilişkili hasta kaydı bulunamadı.' });
        return;
      }
      if (patientId && patientId !== auth.patientId) {
        res.status(403).json({ error: 'Yalnızca kendi adınıza randevu oluşturabilirsiniz.' });
        return;
      }
      patientId = auth.patientId;
    }

    const doctorId = String(req.body?.doktorId || (isDoctorScopedUser(auth) ? auth.doctorId || '' : '')).trim();
    if (isDoctorScopedUser(auth) && (!auth.doctorId || doctorId !== auth.doctorId)) {
      res.status(403).json({ error: 'Doktor yalnızca kendi adına randevu oluşturabilir.' });
      return;
    }

    const dateIso = String(req.body?.tarih || '').slice(0, 10);
    const timeStr = String(req.body?.saat || '').trim();

    if (!patientId || !doctorId || !isIsoDateValid(dateIso) || timeToMinutes(timeStr) < 0) {
      res.status(400).json({ error: 'Hasta, doktor, geçerli tarih (YYYY-MM-DD) ve saat (HH:mm) zorunludur.' });
      return;
    }

    const today = todayIstanbulIso();
    if (dateIso < today) {
      res.status(400).json({ error: 'Geçmiş tarihe randevu oluşturulamaz.' });
      return;
    }
    if (dateIso === today && timeToMinutes(timeStr) <= nowIstanbulMinutes()) {
      res.status(400).json({ error: 'Geçmiş saat dilimine randevu oluşturulamaz.' });
      return;
    }

    const patient = hbysDb.db.prepare('SELECT id, aktif FROM patients WHERE id = ?').get(patientId);
    if (!patient || Number(patient['aktif']) !== 1) {
      res.status(400).json({ error: 'Geçersiz veya pasif hasta kaydı.' });
      return;
    }

    const doctor = hbysDb.db
      .prepare('SELECT id, department_id, aktif, working_hours_json FROM doctors WHERE id = ?')
      .get(doctorId);
    if (!doctor || Number(doctor['aktif']) !== 1) {
      res.status(400).json({ error: 'Geçersiz veya pasif doktor kaydı.' });
      return;
    }

    const dayName = getTurkishDayName(dateIso);
    const workingHours = JSON.parse(String(doctor['working_hours_json'] || '[]')) as Array<{
      gun: string;
      baslangic: string;
      bitis: string;
      aktif: boolean;
    }>;
    const schedule = workingHours.find((w) => w.gun === dayName && w.aktif);
    const reqMin = timeToMinutes(timeStr);
    if (!schedule || reqMin < timeToMinutes(schedule.baslangic) || reqMin >= timeToMinutes(schedule.bitis)) {
      res.status(400).json({ error: 'Seçilen saat doktorun çalışma saatleri dışındadır.' });
      return;
    }

    const id = generateId('apt');
    const now = new Date().toISOString();
    try {
      hbysDb.db
        .prepare(
          `INSERT INTO appointments (id, patient_id, doctor_id, department_id, appointment_date, appointment_time, status, appointment_type, priority, room, complaint, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'Bekliyor', ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          patientId,
          doctorId,
          String(doctor['department_id']),
          dateIso,
          timeStr,
          String(req.body?.tip || 'İlk Muayene'),
          String(req.body?.oncelik || 'Normal'),
          req.body?.oda ? String(req.body.oda) : '101',
          req.body?.sikayet ? String(req.body.sikayet) : null,
          req.body?.notlar ? String(req.body.notlar) : null,
          now,
          now
        );
    } catch (err: unknown) {
      if (String((err as Error).message).includes('UNIQUE')) {
        res.status(409).json({ error: 'Bu doktor ve saat diliminde zaten aktif bir randevu bulunmaktadır.' });
        return;
      }
      throw err;
    }

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'APPOINTMENT_CREATED',
      entityType: 'appointment',
      entityId: id,
      status: 'Başarılı',
    });

    res.status(201).json({ id, hastaId: patientId, doktorId: doctorId, tarih: dateIso, saat: timeStr, durum: 'Bekliyor' });
  });

  router.patch('/appointments/:id', requirePermission('randevu:manage'), (req, res) => {
    const auth = req.auth!;
    const id = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Randevu bulunamadı.' });
      return;
    }
    if (isPatientOnlyUser(auth) && String(existing['patient_id']) !== auth.patientId) {
      res.status(403).json({ error: 'Başka bir hastanın randevusunu güncelleyemezsiniz.' });
      return;
    }
    if (isDoctorScopedUser(auth) && (!auth.doctorId || String(existing['doctor_id']) !== auth.doctorId)) {
      res.status(403).json({ error: 'Başka bir doktora ait randevuyu güncelleyemezsiniz.' });
      return;
    }

    const nextStatus = req.body?.durum ? String(req.body.durum).trim() : String(existing['status']);
    if (!['Bekliyor', 'Geldi', 'Devam Ediyor', 'Tamamlandı', 'İptal', 'Gelmedi'].includes(nextStatus)) {
      res.status(400).json({ error: 'Geçersiz randevu durumu.' });
      return;
    }
    const nextNotes = req.body?.notlar !== undefined ? String(req.body.notlar) : (existing['notes'] as string | null);
    hbysDb.db
      .prepare('UPDATE appointments SET status = ?, notes = ?, updated_at = ? WHERE id = ?')
      .run(nextStatus, nextNotes, new Date().toISOString(), id);

    res.json({ id, durum: nextStatus, notlar: nextNotes });
  });

  router.post('/appointments/:id/cancel', requirePermission('randevu:manage'), (req, res) => {
    const auth = req.auth!;
    const id = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Randevu bulunamadı.' });
      return;
    }
    if (isPatientOnlyUser(auth) && String(existing['patient_id']) !== auth.patientId) {
      res.status(403).json({ error: 'Başka bir hastanın randevusunu iptal edemezsiniz.' });
      return;
    }
    if (isDoctorScopedUser(auth) && (!auth.doctorId || String(existing['doctor_id']) !== auth.doctorId)) {
      res.status(403).json({ error: 'Başka bir doktora ait randevuyu iptal edemezsiniz.' });
      return;
    }
    if (String(existing['status']) === 'Tamamlandı') {
      res.status(409).json({ error: 'Tamamlanmış randevu iptal edilemez.' });
      return;
    }

    const reason = String(req.body?.iptalNedeni || 'Kullanıcı tarafından iptal edildi').trim();
    hbysDb.db
      .prepare("UPDATE appointments SET status = 'İptal', notes = ?, updated_at = ? WHERE id = ?")
      .run(reason, new Date().toISOString(), id);

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'APPOINTMENT_CANCELLED',
      entityType: 'appointment',
      entityId: id,
      status: 'Başarılı',
    });

    res.json({ ok: true, id, durum: 'İptal' });
  });

  // --- Examinations (Clinical Notes strictly isolated) ---

  router.get('/patients/:id/examinations', requireAuth, (req, res) => {
    const auth = req.auth!;
    const patientId = String(req.params['id']);

    // Only patient (self), assigned doctor (muayene:write), or nurse can read examinations; sekreter/mali/admin denied!
    if (!canReadClinicalNotes(auth)) {
      res.status(403).json({ error: 'Klinik muayene kayıtlarına erişim yetkiniz bulunmamaktadır.' });
      return;
    }
    if (!canAccessPatientRecord(hbysDb, auth, patientId)) {
      res.status(403).json({ error: 'Bu hastanın muayene geçmişine erişim yetkiniz yok.' });
      return;
    }

    const rows = hbysDb.db
      .prepare(
        `SELECT e.*, d.title as d_title, d.first_name as d_first, d.last_name as d_last
         FROM examinations e
         JOIN doctors d ON d.id = e.doctor_id
         WHERE e.patient_id = ?
         ORDER BY e.exam_date DESC`
      )
      .all(patientId);

    res.json(
      rows.map((e) => ({
        id: String(e['id']),
        randevuId: e['appointment_id'] ? String(e['appointment_id']) : null,
        hastaId: String(e['patient_id']),
        doktorId: String(e['doctor_id']),
        doktor: `${String(e['d_title'])} ${String(e['d_first'])} ${String(e['d_last'])}`,
        tarih: String(e['exam_date']),
        sikayet: String(e['complaint']),
        fizikMuayene: e['physical_exam'] ? String(e['physical_exam']) : '',
        tani: JSON.parse(String(e['diagnoses_json'] || '[]')),
        tedavi: e['treatment'] ? String(e['treatment']) : '',
        notlar: e['notes'] ? String(e['notes']) : '',
        durum: String(e['status']),
      }))
    );
  });

  router.post('/examinations', requirePermission('muayene:write'), (req, res) => {
    const auth = req.auth!;
    if (!auth.doctorId) {
      res.status(403).json({ error: 'Doktor profili eşleşmeden muayene kaydedilemez.' });
      return;
    }

    const patientId = String(req.body?.hastaId || '').trim();
    const appointmentId = req.body?.randevuId ? String(req.body.randevuId).trim() : null;
    const doctorId = auth.doctorId;
    const complaint = String(req.body?.sikayet || '').trim();

    if (!patientId || !complaint) {
      res.status(400).json({ error: 'Geçerli hastaId ve şikayet zorunludur.' });
      return;
    }

    if (!canAccessPatientRecord(hbysDb, auth, patientId)) {
      res.status(403).json({ error: 'Yalnızca yetkili olduğunuz hastalar için muayene kaydedebilirsiniz.' });
      return;
    }

    const doctor = hbysDb.db.prepare('SELECT id, department_id FROM doctors WHERE id = ?').get(doctorId);
    if (!doctor) {
      res.status(400).json({ error: 'Doktor kaydı bulunamadı.' });
      return;
    }

    if (appointmentId) {
      const appt = hbysDb.db.prepare('SELECT id, patient_id, doctor_id FROM appointments WHERE id = ?').get(appointmentId);
      if (!appt || String(appt['patient_id']) !== patientId || String(appt['doctor_id']) !== doctorId) {
        res.status(403).json({ error: 'Randevu kaydı belirtilen hasta veya doktor ile eşleşmiyor.' });
        return;
      }
    }

    const examId = generateId('exm');
    const now = new Date().toISOString();

    const result = hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare(
          `INSERT INTO examinations (id, appointment_id, patient_id, doctor_id, department_id, exam_date, complaint, physical_exam, diagnoses_json, treatment, medications_json, notes, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tamamlandı', ?, ?)`
        )
        .run(
          examId,
          appointmentId,
          patientId,
          doctorId,
          String(doctor['department_id']),
          now,
          complaint,
          req.body?.fizikMuayene ? String(req.body.fizikMuayene) : null,
          JSON.stringify(Array.isArray(req.body?.tani) ? req.body.tani : []),
          req.body?.tedavi ? String(req.body.tedavi) : null,
          JSON.stringify(Array.isArray(req.body?.ilaclar) ? req.body.ilaclar : []),
          req.body?.notlar ? String(req.body.notlar) : null,
          now,
          now
        );

      if (appointmentId) {
        hbysDb.db
          .prepare("UPDATE appointments SET status = 'Tamamlandı', updated_at = ? WHERE id = ?")
          .run(now, appointmentId);
      }

      const catalogItem = hbysDb.db.prepare("SELECT code, name, unit_price_kurus FROM service_catalog WHERE code = 'MUY001'").get();
      const bill = addBillableInvoiceItemTx(hbysDb, {
        referenceId: `muayene:${appointmentId || examId}`,
        patientId,
        serviceCode: catalogItem ? String(catalogItem['code']) : 'MUY001',
        description: catalogItem ? String(catalogItem['name']) : 'Poliklinik Muayenesi',
        category: 'Muayene',
        unitPriceKurus: catalogItem ? Number(catalogItem['unit_price_kurus']) : 25000,
      });

      recordAudit(hbysDb, {
        actorUserId: auth.userId,
        actorName: auth.name,
        action: 'EXAMINATION_SAVED',
        entityType: 'examination',
        entityId: examId,
        status: 'Başarılı',
        details: { patientId, invoiceId: bill.invoiceId },
      });

      return { examId, invoiceId: bill.invoiceId };
    });

    res.status(201).json({ id: result.examId, hastaId: patientId, doktorId: doctorId, invoiceId: result.invoiceId, durum: 'Tamamlandı' });
  });

  // --- Clinical Orders (Lab & Radiology) ---

  router.post('/orders', requirePermission('istem:create'), (req, res) => {
    const auth = req.auth!;
    const patientId = String(req.body?.hastaId || '').trim();
    const examId = req.body?.muayeneId ? String(req.body.muayeneId).trim() : null;
    const doctorId = auth.doctorId || String(req.body?.doktorId || '').trim();
    const orderType = String(req.body?.tip || '').trim();
    const testName = String(req.body?.testAdi || '').trim();
    const category = String(req.body?.kategori || (orderType === 'Radyoloji' ? 'Radyoloji' : 'Biyokimya')).trim();
    const idempotencyKey = req.headers['x-idempotency-key']
      ? String(req.headers['x-idempotency-key']).trim()
      : req.body?.idempotencyKey
        ? String(req.body.idempotencyKey).trim()
        : null;

    if (!patientId || !doctorId || !testName || !['Laboratuvar', 'Radyoloji'].includes(orderType)) {
      res.status(400).json({ error: 'Geçerli hastaId, doktorId, tip (Laboratuvar/Radyoloji) ve testAdi zorunludur.' });
      return;
    }

    if (!canAccessPatientRecord(hbysDb, auth, patientId)) {
      res.status(403).json({ error: 'Bu hasta için tetkik istemi oluşturma yetkiniz bulunmamaktadır.' });
      return;
    }
    if (!hbysDb.db.prepare('SELECT id FROM doctors WHERE id = ?').get(doctorId)) {
      res.status(400).json({ error: 'Geçersiz doktor ID.' });
      return;
    }
    if (examId) {
      const ex = hbysDb.db.prepare('SELECT id, patient_id FROM examinations WHERE id = ?').get(examId);
      if (!ex || String(ex['patient_id']) !== patientId) {
        res.status(400).json({ error: 'Muayene ID belirtilen hasta ile eşleşmiyor.' });
        return;
      }
    }

    if (idempotencyKey) {
      const existing = hbysDb.db.prepare('SELECT * FROM clinical_orders WHERE idempotency_key = ?').get(idempotencyKey);
      if (existing) {
        res.status(200).json({
          id: String(existing['id']),
          hastaId: String(existing['patient_id']),
          muayeneId: existing['examination_id'] ? String(existing['examination_id']) : null,
          tip: String(existing['order_type']),
          testAdi: String(existing['test_name']),
          durum: String(existing['status']),
          deduplicated: true,
        });
        return;
      }
    }

    const orderId = generateId('ord');
    const initialStatus = orderType === 'Radyoloji' ? 'İstek Verildi' : 'Bekliyor';
    const now = new Date().toISOString();
    const barcode = orderType === 'Laboratuvar' ? `LAB-${orderId.slice(-8).toUpperCase()}` : null;

    hbysDb.db
      .prepare(
        `INSERT INTO clinical_orders (id, examination_id, patient_id, doctor_id, department_name, order_type, category, test_name, priority, status, barcode, doctor_note, idempotency_key, requested_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderId,
        examId,
        patientId,
        doctorId,
        auth.department || 'Poliklinik',
        orderType,
        category,
        testName,
        req.body?.acilDurum ? 'Acil' : 'Normal',
        initialStatus,
        barcode,
        req.body?.doktorNotu ? String(req.body.doktorNotu) : null,
        idempotencyKey,
        now,
        now
      );

    res.status(201).json({
      id: orderId,
      hastaId: patientId,
      muayeneId: examId,
      tip: orderType,
      testAdi: testName,
      durum: initialStatus,
      barkod: barcode,
    });
  });

  // --- Lab Queue, Results & Approval (Strictly scoped by duty & doctor assignment) ---

  router.get('/lab/orders', requireAuth, (req, res) => {
    const auth = req.auth!;
    const isLabStaff = auth.permissions.includes('lab:process') || auth.permissions.includes('lab:approve');
    const isDoctorWithProfile = auth.roles.includes('doktor') && Boolean(auth.doctorId);

    // istem:create alone (e.g., nurse) or doctor without doctorId CANNOT list arbitrary patients' lab orders!
    if (!isLabStaff && !isDoctorWithProfile) {
      res.status(403).json({ error: 'Laboratuvar istem kuyruğuna erişim yetkiniz bulunmamaktadır.' });
      return;
    }

    const rows = isLabStaff
      ? hbysDb.db
          .prepare(
            `SELECT o.*, p.first_name, p.last_name, p.tc_kimlik, r.id as result_id, r.status as result_status, r.results_json, r.doctor_comment, r.entered_by_name
             FROM clinical_orders o
             JOIN patients p ON p.id = o.patient_id
             LEFT JOIN lab_results r ON r.order_id = o.id
             WHERE o.order_type = 'Laboratuvar'
             ORDER BY o.requested_at DESC`
          )
          .all()
      : hbysDb.db
          .prepare(
            `SELECT o.*, p.first_name, p.last_name, p.tc_kimlik, r.id as result_id, r.status as result_status, r.results_json, r.doctor_comment, r.entered_by_name
             FROM clinical_orders o
             JOIN patients p ON p.id = o.patient_id
             LEFT JOIN lab_results r ON r.order_id = o.id
             WHERE o.order_type = 'Laboratuvar' AND o.doctor_id = ?
             ORDER BY o.requested_at DESC`
          )
          .all(auth.doctorId);

    res.json(
      rows.map((r) => {
        const resultStatus = r['result_status'] ? String(r['result_status']) : null;
        // Non-lab staff (doctors) can ONLY see approved result values, never unapproved drafts
        const canSeeResultValues = isLabStaff || resultStatus === 'Onaylandı';
        return {
          id: String(r['id']),
          hastaId: String(r['patient_id']),
          hastaAdi: `${String(r['first_name'])} ${String(r['last_name'])}`,
          hastaTcMasked: maskTcKimlik(String(r['tc_kimlik'])),
          muayeneId: r['examination_id'] ? String(r['examination_id']) : null,
          testAdi: String(r['test_name']),
          kategori: String(r['category']),
          departman: String(r['department_name']),
          oncelik: String(r['priority']),
          durum: String(r['status']),
          barkod: r['barcode'] ? String(r['barcode']) : null,
          istenmeTarihi: String(r['requested_at']),
          resultId: r['result_id'] ? String(r['result_id']) : null,
          resultStatus,
          laborant: r['entered_by_name'] ? String(r['entered_by_name']) : null,
          doktorYorumu: canSeeResultValues && r['doctor_comment'] ? String(r['doctor_comment']) : null,
          sonuclar: canSeeResultValues && r['results_json'] ? JSON.parse(String(r['results_json'])) : [],
        };
      })
    );
  });

  router.patch('/lab/orders/:id/status', requirePermission('lab:process'), (req, res) => {
    const orderId = String(req.params['id']);
    const nextStatus = String(req.body?.durum || '').trim();
    const order = hbysDb.db
      .prepare("SELECT id, status FROM clinical_orders WHERE id = ? AND order_type = 'Laboratuvar'")
      .get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Laboratuvar istemi bulunamadı.' });
      return;
    }

    const current = String(order['status']);
    const allowed = LAB_STATE_TRANSITIONS[current] ?? [];
    if (!allowed.includes(nextStatus) || nextStatus === 'Onaylandı' || nextStatus === 'Sonuç Girildi') {
      res.status(409).json({ error: `Geçersiz durum geçişi: ${current} -> ${nextStatus}` });
      return;
    }

    hbysDb.db
      .prepare('UPDATE clinical_orders SET status = ?, updated_at = ? WHERE id = ?')
      .run(nextStatus, new Date().toISOString(), orderId);
    res.json({ id: orderId, durum: nextStatus });
  });

  router.post('/lab/orders/:id/result', requirePermission('lab:process'), (req, res) => {
    const auth = req.auth!;
    const orderId = String(req.params['id']);
    const sonuclar = Array.isArray(req.body?.sonuclar) ? req.body.sonuclar : [];
    if (sonuclar.length === 0) {
      res.status(400).json({ error: 'En az bir laboratuvar parametre sonucu girilmelidir.' });
      return;
    }

    const order = hbysDb.db
      .prepare("SELECT * FROM clinical_orders WHERE id = ? AND order_type = 'Laboratuvar'")
      .get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Laboratuvar istemi bulunamadı.' });
      return;
    }

    const currentStatus = String(order['status']);
    if (currentStatus === 'Onaylandı' || currentStatus === 'İptal') {
      res.status(409).json({ error: 'Onaylanmış veya iptal edilmiş kayıt doğrudan değiştirilemez.' });
      return;
    }

    const now = new Date().toISOString();
    const existingResult = hbysDb.db.prepare('SELECT * FROM lab_results WHERE order_id = ?').get(orderId);
    let resultId: string;

    hbysDb.withTransaction(() => {
      if (existingResult) {
        resultId = String(existingResult['id']);
        const history = JSON.parse(String(existingResult['revision_history_json'] || '[]'));
        history.push({
          revisedAt: now,
          revisedBy: auth.name,
          previousResults: JSON.parse(String(existingResult['results_json'] || '[]')),
          reason: String(req.body?.revizyonNedeni || 'Sonuç güncellendi'),
        });
        hbysDb.db
          .prepare(
            `UPDATE lab_results SET results_json = ?, doctor_comment = ?, status = 'Onay Bekliyor', revision_history_json = ?, updated_at = ? WHERE id = ?`
          )
          .run(JSON.stringify(sonuclar), String(req.body?.doktorYorumu || ''), JSON.stringify(history), now, resultId);
      } else {
        resultId = generateId('lres');
        hbysDb.db
          .prepare(
            `INSERT INTO lab_results (id, order_id, patient_id, results_json, doctor_comment, entered_by_user_id, entered_by_name, status, revision_history_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Onay Bekliyor', '[]', ?, ?)`
          )
          .run(resultId, orderId, String(order['patient_id']), JSON.stringify(sonuclar), String(req.body?.doktorYorumu || ''), auth.userId, auth.name, now, now);
      }

      hbysDb.db
        .prepare("UPDATE clinical_orders SET status = 'Sonuç Girildi', updated_at = ? WHERE id = ?")
        .run(now, orderId);
    });

    res.status(201).json({ id: resultId!, orderId, durum: 'Onay Bekliyor' });
  });

  router.post('/lab/results/:id/approve', requirePermission('lab:approve'), (req, res) => {
    const auth = req.auth!;
    const resultId = String(req.params['id']);
    const resultRow = hbysDb.db.prepare('SELECT * FROM lab_results WHERE id = ?').get(resultId);
    if (!resultRow) {
      res.status(404).json({ error: 'Onaylanacak laboratuvar sonucu bulunamadı.' });
      return;
    }
    const parsedValues = JSON.parse(String(resultRow['results_json'] || '[]'));
    if (!Array.isArray(parsedValues) || parsedValues.length === 0) {
      res.status(400).json({ error: 'Sonuç değerleri girilmeden onay yapılamaz.' });
      return;
    }
    if (String(resultRow['status']) === 'Onaylandı') {
      res.status(409).json({ error: 'Bu laboratuvar sonucu zaten onaylanmıştır.' });
      return;
    }

    const order = hbysDb.db.prepare('SELECT * FROM clinical_orders WHERE id = ?').get(String(resultRow['order_id']));
    const now = new Date().toISOString();

    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare(
          `UPDATE lab_results SET status = 'Onaylandı', approved_by_user_id = ?, approved_by_name = ?, approved_at = ?, updated_at = ? WHERE id = ?`
        )
        .run(auth.userId, auth.name, now, now, resultId);

      hbysDb.db
        .prepare("UPDATE clinical_orders SET status = 'Onaylandı', updated_at = ? WHERE id = ?")
        .run(now, String(resultRow['order_id']));

      const testName = order ? String(order['test_name']) : 'Laboratuvar Testi';
      const cat = hbysDb.db.prepare('SELECT code, unit_price_kurus FROM service_catalog WHERE name = ?').get(testName);

      addBillableInvoiceItemTx(hbysDb, {
        referenceId: `lab:${resultId}`,
        patientId: String(resultRow['patient_id']),
        serviceCode: cat ? String(cat['code']) : 'LAB002',
        description: testName,
        category: 'Test',
        unitPriceKurus: cat ? Number(cat['unit_price_kurus']) : 18500,
      });

      recordAudit(hbysDb, {
        actorUserId: auth.userId,
        actorName: auth.name,
        action: 'LAB_RESULT_APPROVED',
        entityType: 'lab_result',
        entityId: resultId,
        status: 'Başarılı',
      });
    });

    res.json({ ok: true, id: resultId, durum: 'Onaylandı' });
  });

  // --- Radiology Orders, Reports & Approval (Strictly scoped by duty & doctor assignment) ---

  router.get('/radiology/orders', requireAuth, (req, res) => {
    const auth = req.auth!;
    const isRadStaff = auth.permissions.includes('radyoloji:process') || auth.permissions.includes('radyoloji:approve');
    const isDoctorWithProfile = auth.roles.includes('doktor') && Boolean(auth.doctorId);

    if (!isRadStaff && !isDoctorWithProfile) {
      res.status(403).json({ error: 'Radyoloji istem kuyruğuna erişim yetkiniz bulunmamaktadır.' });
      return;
    }

    const rows = isRadStaff
      ? hbysDb.db
          .prepare(
            `SELECT o.*, p.first_name, p.last_name, p.tc_kimlik, r.id as report_id, r.findings, r.impression, r.approval_status, r.approved_at, r.entered_by_name
             FROM clinical_orders o
             JOIN patients p ON p.id = o.patient_id
             LEFT JOIN radiology_reports r ON r.order_id = o.id
             WHERE o.order_type = 'Radyoloji'
             ORDER BY o.requested_at DESC`
          )
          .all()
      : hbysDb.db
          .prepare(
            `SELECT o.*, p.first_name, p.last_name, p.tc_kimlik, r.id as report_id, r.findings, r.impression, r.approval_status, r.approved_at, r.entered_by_name
             FROM clinical_orders o
             JOIN patients p ON p.id = o.patient_id
             LEFT JOIN radiology_reports r ON r.order_id = o.id
             WHERE o.order_type = 'Radyoloji' AND o.doctor_id = ?
             ORDER BY o.requested_at DESC`
          )
          .all(auth.doctorId);

    res.json(
      rows.map((r) => {
        const approvalStatus = r['approval_status'] ? String(r['approval_status']) : null;
        // Non-radiology staff (doctors) can ONLY see approved reports, never unapproved drafts
        const canSeeReport = Boolean(r['report_id']) && (isRadStaff || approvalStatus === 'Onaylandı');
        return {
          id: String(r['id']),
          hastaId: String(r['patient_id']),
          hastaAdi: `${String(r['first_name'])} ${String(r['last_name'])}`,
          hastaTcMasked: maskTcKimlik(String(r['tc_kimlik'])),
          departman: String(r['department_name']),
          tetkikAdi: String(r['test_name']),
          oncelik: String(r['priority']),
          durum: String(r['status']),
          istekTarihi: String(r['requested_at']),
          rapor: canSeeReport
            ? {
                id: String(r['report_id']),
                bulgu: String(r['findings']),
                sonuc: String(r['impression']),
                onayDurum: approvalStatus,
                onayTarihi: r['approved_at'] ? String(r['approved_at']) : undefined,
                raporlayan: r['entered_by_name'] ? String(r['entered_by_name']) : undefined,
              }
            : null,
        };
      })
    );
  });

  router.patch('/radiology/orders/:id/status', requirePermission('radyoloji:process'), (req, res) => {
    const orderId = String(req.params['id']);
    const nextStatus = String(req.body?.durum || '').trim();
    const order = hbysDb.db
      .prepare("SELECT id, status FROM clinical_orders WHERE id = ? AND order_type = 'Radyoloji'")
      .get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Radyoloji istemi bulunamadı.' });
      return;
    }
    const current = String(order['status']);
    const allowed = RAD_STATE_TRANSITIONS[current] ?? [];
    if (!allowed.includes(nextStatus) || nextStatus === 'Rapor Tamamlandı') {
      res.status(409).json({ error: `Geçersiz radyoloji durum geçişi: ${current} -> ${nextStatus}` });
      return;
    }
    hbysDb.db
      .prepare('UPDATE clinical_orders SET status = ?, updated_at = ? WHERE id = ?')
      .run(nextStatus, new Date().toISOString(), orderId);
    res.json({ id: orderId, durum: nextStatus });
  });

  router.post('/radiology/orders/:id/report', requirePermission('radyoloji:process'), (req, res) => {
    const auth = req.auth!;
    const orderId = String(req.params['id']);
    const bulgular = String(req.body?.bulgular || '').trim();
    const sonuc = String(req.body?.sonuc || '').trim();
    if (!bulgular || !sonuc) {
      res.status(400).json({ error: 'Radyoloji bulguları ve sonuç özeti zorunludur.' });
      return;
    }

    const order = hbysDb.db
      .prepare("SELECT * FROM clinical_orders WHERE id = ? AND order_type = 'Radyoloji'")
      .get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Radyoloji istemi bulunamadı.' });
      return;
    }
    if (String(order['status']) === 'Rapor Tamamlandı' || String(order['status']) === 'Teslim Edildi') {
      res.status(409).json({ error: 'Onaylanmış radyoloji raporu sessizce değiştirilemez.' });
      return;
    }

    const now = new Date().toISOString();
    const existing = hbysDb.db.prepare('SELECT * FROM radiology_reports WHERE order_id = ?').get(orderId);
    let reportId: string;

    hbysDb.withTransaction(() => {
      if (existing) {
        reportId = String(existing['id']);
        const history = JSON.parse(String(existing['revision_history_json'] || '[]'));
        history.push({ revisedAt: now, revisedBy: auth.name, previousImpression: String(existing['impression']) });
        hbysDb.db
          .prepare(
            `UPDATE radiology_reports SET findings = ?, impression = ?, recommendations = ?, approval_status = 'Taslak', revision_history_json = ?, updated_at = ? WHERE id = ?`
          )
          .run(bulgular, sonuc, req.body?.oneriler ? String(req.body.oneriler) : null, JSON.stringify(history), now, reportId);
      } else {
        reportId = generateId('rpr');
        hbysDb.db
          .prepare(
            `INSERT INTO radiology_reports (id, order_id, patient_id, modality, findings, impression, recommendations, entered_by_user_id, entered_by_name, approval_status, revision_history_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Taslak', '[]', ?, ?)`
          )
          .run(
            reportId,
            orderId,
            String(order['patient_id']),
            String(order['test_name']),
            bulgular,
            sonuc,
            req.body?.oneriler ? String(req.body.oneriler) : null,
            auth.userId,
            auth.name,
            now,
            now
          );
      }
      hbysDb.db
        .prepare("UPDATE clinical_orders SET status = 'Rapor Yazılıyor', updated_at = ? WHERE id = ?")
        .run(now, orderId);
    });

    res.status(201).json({ id: reportId!, orderId, onayDurum: 'Taslak' });
  });

  router.post('/radiology/orders/:id/approve', requirePermission('radyoloji:approve'), (req, res) => {
    const auth = req.auth!;
    const orderId = String(req.params['id']);
    const order = hbysDb.db
      .prepare("SELECT * FROM clinical_orders WHERE id = ? AND order_type = 'Radyoloji'")
      .get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Radyoloji istemi bulunamadı.' });
      return;
    }

    const report = hbysDb.db.prepare('SELECT * FROM radiology_reports WHERE order_id = ?').get(orderId);
    if (!report || !String(report['findings']).trim() || !String(report['impression']).trim()) {
      res.status(400).json({ error: 'Radyoloji raporu girilmeden onay yapılamaz.' });
      return;
    }
    if (String(report['approval_status']) === 'Onaylandı') {
      res.status(409).json({ error: 'Bu radyoloji raporu zaten onaylanmıştır.' });
      return;
    }

    const now = new Date().toISOString();
    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare(
          `UPDATE radiology_reports SET approval_status = 'Onaylandı', approved_by_user_id = ?, approved_by_name = ?, approved_at = ?, updated_at = ? WHERE id = ?`
        )
        .run(auth.userId, auth.name, now, now, String(report['id']));

      hbysDb.db
        .prepare("UPDATE clinical_orders SET status = 'Rapor Tamamlandı', updated_at = ? WHERE id = ?")
        .run(now, orderId);

      const testName = String(order['test_name']);
      const cat = hbysDb.db.prepare('SELECT code, unit_price_kurus FROM service_catalog WHERE name = ?').get(testName);

      addBillableInvoiceItemTx(hbysDb, {
        referenceId: `rad:${orderId}`,
        patientId: String(order['patient_id']),
        serviceCode: cat ? String(cat['code']) : 'RAD001',
        description: testName,
        category: 'Test',
        unitPriceKurus: cat ? Number(cat['unit_price_kurus']) : 35000,
      });

      recordAudit(hbysDb, {
        actorUserId: auth.userId,
        actorName: auth.name,
        action: 'RADIOLOGY_REPORT_APPROVED',
        entityType: 'radiology_report',
        entityId: String(report['id']),
        status: 'Başarılı',
      });
    });

    res.json({ ok: true, orderId, durum: 'Rapor Tamamlandı' });
  });

  // Approved clinical results for doctor/patient view (isolated per patient, blocked for sekreter/mali/admin!)
  router.get('/patients/:id/results', requireAuth, (req, res) => {
    const auth = req.auth!;
    const patientId = String(req.params['id']);
    if (!canReadClinicalNotes(auth)) {
      res.status(403).json({ error: 'Klinik tetkik sonuçlarına erişim yetkiniz bulunmamaktadır.' });
      return;
    }
    if (!canAccessPatientRecord(hbysDb, auth, patientId)) {
      res.status(403).json({ error: 'Bu hastanın tetkik sonuçlarına erişim yetkiniz yok.' });
      return;
    }

    const labRows = hbysDb.db
      .prepare(
        `SELECT r.id, o.test_name, r.approved_at, r.results_json, r.status
         FROM lab_results r JOIN clinical_orders o ON o.id = r.order_id
         WHERE r.patient_id = ? AND r.status = 'Onaylandı'`
      )
      .all(patientId);

    const radRows = hbysDb.db
      .prepare(
        `SELECT r.id, o.test_name, r.approved_at, r.findings, r.impression, r.approval_status
         FROM radiology_reports r JOIN clinical_orders o ON o.id = r.order_id
         WHERE r.patient_id = ? AND r.approval_status = 'Onaylandı'`
      )
      .all(patientId);

    res.json({
      lab: labRows.map((l) => ({
        id: String(l['id']),
        testAdi: String(l['test_name']),
        tarih: String(l['approved_at']),
        durum: String(l['status']),
        sonuclar: JSON.parse(String(l['results_json'] || '[]')),
      })),
      radiology: radRows.map((r) => ({
        id: String(r['id']),
        testAdi: String(r['test_name']),
        tarih: String(r['approved_at']),
        bulgu: String(r['findings']),
        sonuc: String(r['impression']),
        durum: String(r['approval_status']),
      })),
    });
  });

  return router;
}
