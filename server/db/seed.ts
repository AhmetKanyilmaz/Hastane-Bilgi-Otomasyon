import { HbysDatabase, hashPassword } from './database.js';

export const ALL_PERMISSIONS: Array<{ key: string; label: string }> = [
  { key: 'hasta:read', label: 'Hasta Görüntüleme' },
  { key: 'hasta:write', label: 'Hasta Kayıt/Güncelleme' },
  { key: 'randevu:manage', label: 'Randevu Yönetimi' },
  { key: 'muayene:write', label: 'Muayene Kaydı' },
  { key: 'istem:create', label: 'Tetkik İstemi' },
  { key: 'lab:process', label: 'Lab Sonuç Girişi' },
  { key: 'lab:approve', label: 'Lab Sonuç Onayı' },
  { key: 'radyoloji:process', label: 'Radyoloji İşlem/Rapor' },
  { key: 'radyoloji:approve', label: 'Radyoloji Rapor Onayı' },
  { key: 'fatura:manage', label: 'Fatura & Tahsilat' },
  { key: 'stok:manage', label: 'Stok & Tedarikçi' },
  { key: 'ik:manage', label: 'İK & Personel' },
  { key: 'rapor:view', label: 'Raporlama' },
  { key: 'rapor:export', label: 'Rapor Dışa Aktarma (CSV)' },
  { key: 'admin:manage', label: 'Sistem Yönetimi' },
];

export const BUILT_IN_ROLES: Array<{ id: string; label: string; defaultRoute: string; permissions: string[] }> = [
  {
    id: 'admin',
    label: 'Sistem Yöneticisi',
    defaultRoute: '/dashboard',
    permissions: ['admin:manage', 'fatura:manage', 'stok:manage', 'ik:manage', 'rapor:view', 'rapor:export'],
  },
  {
    id: 'hastane_yoneticisi',
    label: 'Hastane Yöneticisi',
    defaultRoute: '/dashboard',
    permissions: ['fatura:manage', 'stok:manage', 'ik:manage', 'rapor:view', 'rapor:export'],
  },
  {
    id: 'doktor',
    label: 'Doktor',
    defaultRoute: '/doktor-ekrani',
    permissions: ['hasta:read', 'hasta:write', 'randevu:manage', 'muayene:write', 'istem:create', 'rapor:view', 'rapor:export'],
  },
  {
    id: 'hemsire',
    label: 'Hemşire',
    defaultRoute: '/hastalar',
    permissions: ['hasta:read', 'randevu:manage', 'istem:create'],
  },
  {
    id: 'laborant',
    label: 'Laborant',
    defaultRoute: '/laborant-ekrani',
    permissions: ['lab:process', 'lab:approve'],
  },
  {
    id: 'radyoloji_teknisyeni',
    label: 'Radyoloji Teknisyeni',
    defaultRoute: '/radyoloji',
    permissions: ['radyoloji:process', 'radyoloji:approve'],
  },
  {
    id: 'mali_personel',
    label: 'Mali Personel',
    defaultRoute: '/mali-isler',
    permissions: ['fatura:manage', 'stok:manage', 'rapor:view', 'rapor:export'],
  },
  {
    id: 'ik_personeli',
    label: 'İK Personeli',
    defaultRoute: '/insan-kaynaklari',
    permissions: ['ik:manage'],
  },
  {
    id: 'depo_sorumlusu',
    label: 'Depo Sorumlusu',
    defaultRoute: '/stok-yonetimi',
    permissions: ['stok:manage'],
  },
  {
    id: 'sekreter',
    label: 'Hasta Kabul / Sekreter',
    defaultRoute: '/randevular',
    permissions: ['hasta:read', 'hasta:write', 'randevu:manage'],
  },
  {
    id: 'eczaci',
    label: 'Eczacı / Stok Sorumlusu',
    defaultRoute: '/stok-yonetimi',
    permissions: ['stok:manage'],
  },
  {
    id: 'hasta',
    label: 'Hasta',
    defaultRoute: '/doktor-randevu',
    permissions: ['randevu:manage'],
  },
];

const SEED_USERS = [
  { id: 'usr_dr_ahmet', name: 'Dr. Ahmet Yılmaz', email: 'dr.ahmet@hastane.com', role: 'doktor', department: 'Dahiliye', specialization: 'İç Hastalıkları' },
  { id: 'usr_dr_fatma', name: 'Doç. Dr. Fatma Demir', email: 'dr.fatma@hastane.com', role: 'doktor', department: 'Kardiyoloji', specialization: 'Kardiyoloji' },
  { id: 'usr_lab_ayse', name: 'Ayşe Kaya', email: 'ayse.kaya@hastane.com', role: 'laborant', department: 'Laboratuvar' },
  { id: 'usr_mali_mehmet', name: 'Mehmet Demir', email: 'mehmet.demir@hastane.com', role: 'mali_personel', department: 'Mali İşler' },
  { id: 'usr_admin', name: 'Admin User', email: 'admin@hastane.com', role: 'admin', department: 'Bilgi İşlem' },
  { id: 'usr_hem_zeynep', name: 'Zeynep Arslan', email: 'zeynep.arslan@hastane.com', role: 'hemsire', department: 'Poliklinik Hemşireliği' },
  { id: 'usr_rad_caner', name: 'Caner Yıldız', email: 'caner.yildiz@hastane.com', role: 'radyoloji_teknisyeni', department: 'Radyoloji' },
  { id: 'usr_sek_elif', name: 'Elif Şahin', email: 'elif.sahin@hastane.com', role: 'sekreter', department: 'Hasta Kabul' },
  { id: 'usr_ecz_murat', name: 'Ecz. Murat Aydın', email: 'murat.aydin@hastane.com', role: 'eczaci', department: 'Eczane ve Stok' },
  { id: 'usr_hasta_deniz', name: 'Deniz Öztürk', email: 'deniz.ozturk@hastane.com', role: 'hasta', department: 'Hasta Portalı' },
  { id: 'usr_yon_selim', name: 'Selim Karahan', email: 'selim.karahan@hastane.com', role: 'hastane_yoneticisi', department: 'Başhekimlik / Yönetim' },
  { id: 'usr_ik_gamze', name: 'Gamze Çelik', email: 'gamze.celik@hastane.com', role: 'ik_personeli', department: 'İnsan Kaynakları' },
  { id: 'usr_depo_burak', name: 'Burak Koç', email: 'burak.koc@hastane.com', role: 'depo_sorumlusu', department: 'Merkez Depo' },
];

const FORBIDDEN_DEV_PASSWORDS = new Set(['123456', 'HbysDemo!2026', 'admin', 'password', 'REPLACE_BEFORE_LOCAL_SEED']);

function todayIsoDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Seeds only the structural RBAC catalog (permissions, 12 built-in roles, departments, service catalog).
 * Safe in ALL environments including production — creates ZERO user accounts or demo records.
 */
export function seedBaseCatalog(hbysDb: HbysDatabase): void {
  const now = new Date().toISOString();
  hbysDb.withTransaction(() => {
    const insertPerm = hbysDb.db.prepare('INSERT OR IGNORE INTO permissions (key, label) VALUES (?, ?)');
    for (const p of ALL_PERMISSIONS) {
      insertPerm.run(p.key, p.label);
    }

    const insertRole = hbysDb.db.prepare(
      'INSERT OR IGNORE INTO roles (id, label, default_route, is_system, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)'
    );
    const insertRolePerm = hbysDb.db.prepare(
      'INSERT OR IGNORE INTO role_permissions (role_id, permission_key) VALUES (?, ?)'
    );
    for (const r of BUILT_IN_ROLES) {
      insertRole.run(r.id, r.label, r.defaultRoute, now, now);
      for (const perm of r.permissions) {
        insertRolePerm.run(r.id, perm);
      }
    }

    const departments = [
      { id: 'dept_dah', code: 'DAH', name: 'Dahiliye', desc: 'İç hastalıkları polikliniği', cat: 'Dahili Tıp', color: '#0f4c81' },
      { id: 'dept_kar', code: 'KAR', name: 'Kardiyoloji', desc: 'Kalp ve damar hastalıkları', cat: 'Dahili Tıp', color: '#0ea5a4' },
      { id: 'dept_ort', code: 'ORT', name: 'Ortopedi', desc: 'Ortopedi ve travmatoloji', cat: 'Cerrahi', color: '#1d4ed8' },
      { id: 'dept_nor', code: 'NOR', name: 'Nöroloji', desc: 'Sinir sistemi hastalıkları', cat: 'Dahili Tıp', color: '#0284c7' },
      { id: 'dept_ped', code: 'PED', name: 'Pediatri', desc: 'Çocuk sağlığı ve hastalıkları', cat: 'Çocuk Sağlığı', color: '#0891b2' },
    ];
    const insertDept = hbysDb.db.prepare(
      'INSERT OR IGNORE INTO departments (id, code, name, description, category, color, aktif) VALUES (?, ?, ?, ?, ?, ?, 1)'
    );
    for (const d of departments) {
      insertDept.run(d.id, d.code, d.name, d.desc, d.cat, d.color);
    }

    const catalog = [
      { code: 'MUY001', name: 'Poliklinik Muayenesi', cat: 'Muayene', price: 25000 },
      { code: 'MUY002', name: 'Kardiyoloji Muayenesi', cat: 'Muayene', price: 32000 },
      { code: 'LAB001', name: 'Tam Kan Sayımı', cat: 'Test', price: 12000 },
      { code: 'LAB002', name: 'Biyokimya Paneli', cat: 'Test', price: 18500 },
      { code: 'LAB003', name: 'HbA1c', cat: 'Test', price: 14000 },
      { code: 'RAD001', name: 'Akciğer Grafisi', cat: 'Test', price: 22000 },
      { code: 'RAD002', name: 'Toraks BT', cat: 'Test', price: 65000 },
      { code: 'RAD003', name: 'Kalp MR', cat: 'Test', price: 120000 },
    ];
    const insertCat = hbysDb.db.prepare(
      'INSERT OR IGNORE INTO service_catalog (code, name, category, unit_price_kurus, aktif) VALUES (?, ?, ?, ?, 1)'
    );
    for (const c of catalog) {
      insertCat.run(c.code, c.name, c.cat, c.price);
    }
  });
}

/**
 * Creates an initial administrator account via explicit bootstrap configuration (safe for production).
 * Rejects weak or default development passwords.
 */
export function bootstrapAdminUser(
  hbysDb: HbysDatabase,
  params: { name: string; email: string; password: string; department?: string }
): { id: string; email: string } {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!name || !email || !email.includes('@')) {
    throw new Error('Geçerli yönetici adı ve e-posta adresi zorunludur.');
  }
  if (!password || password.length < 12 || FORBIDDEN_DEV_PASSWORDS.has(password)) {
    throw new Error(
      'Yönetici parolası en az 12 karakter olmalı ve varsayılan geliştirme parolaları kullanılamaz.'
    );
  }

  seedBaseCatalog(hbysDb);

  const existing = hbysDb.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new Error(`Bu e-posta adresi zaten kayıtlı: ${email}`);
  }

  const now = new Date().toISOString();
  const id = `usr_admin_${Date.now().toString(36)}`;
  const pwHash = hashPassword(password);

  hbysDb.withTransaction(() => {
    hbysDb.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, primary_role, department, aktif, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, 1, ?, ?)`
      )
      .run(id, name, email, pwHash, (params.department || 'Bilgi İşlem').trim(), now, now);
    hbysDb.db.prepare("INSERT INTO user_roles (user_id, role_id) VALUES (?, 'admin')").run(id);
  });

  return { id, email };
}

/**
 * Seeds synthetic demo users and clinical/operational records.
 * Strictly blocked in production (NODE_ENV === 'production').
 */
export function seedDemoDatabase(
  hbysDb: HbysDatabase,
  options: { isProduction: boolean; seedPassword?: string }
): void {
  if (options.isProduction) {
    throw new Error('FATAL: Demo user seeding is strictly forbidden in production.');
  }

  seedBaseCatalog(hbysDb);

  const existingUsers = hbysDb.db.prepare('SELECT COUNT(*) as cnt FROM users').get();
  if (existingUsers && Number(existingUsers['cnt']) > 0) {
    return;
  }

  const envPw = (process.env['SEED_USER_PASSWORD'] || '').trim();
  const resolvedPassword =
    options.seedPassword || (envPw && !envPw.includes('REPLACE_') ? envPw : 'HbysDemo!2026');

  const now = new Date().toISOString();
  const today = todayIsoDate();
  const passwordHash = hashPassword(resolvedPassword);

  hbysDb.withTransaction(() => {
    const insertUser = hbysDb.db.prepare(
      `INSERT INTO users (id, name, email, password_hash, primary_role, department, specialization, aktif, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const insertUserRole = hbysDb.db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)');
    for (const u of SEED_USERS) {
      insertUser.run(u.id, u.name, u.email, passwordHash, u.role, u.department, u.specialization ?? null, now, now);
      insertUserRole.run(u.id, u.role);
    }

    const defaultHours = JSON.stringify([
      { gun: 'Pazartesi', baslangic: '09:00', bitis: '17:00', aktif: true },
      { gun: 'Salı', baslangic: '09:00', bitis: '17:00', aktif: true },
      { gun: 'Çarşamba', baslangic: '09:00', bitis: '17:00', aktif: true },
      { gun: 'Perşembe', baslangic: '09:00', bitis: '17:00', aktif: true },
      { gun: 'Cuma', baslangic: '09:00', bitis: '17:00', aktif: true },
      { gun: 'Cumartesi', baslangic: '09:00', bitis: '13:00', aktif: true },
    ]);
    const doctors = [
      { id: 'doc_ahmet', userId: 'usr_dr_ahmet', deptId: 'dept_dah', title: 'Uzm. Dr.', first: 'Ahmet', last: 'Yılmaz', spec: 'İç Hastalıkları', email: 'dr.ahmet@hastane.com', phone: '0532 100 0001', exp: 14 },
      { id: 'doc_fatma', userId: 'usr_dr_fatma', deptId: 'dept_kar', title: 'Doç. Dr.', first: 'Fatma', last: 'Demir', spec: 'Kardiyoloji', email: 'dr.fatma@hastane.com', phone: '0532 100 0002', exp: 12 },
      { id: 'doc_mehmet', userId: null, deptId: 'dept_ort', title: 'Prof. Dr.', first: 'Mehmet', last: 'Özkan', spec: 'Ortopedi', email: 'dr.mehmet@hastane.com', phone: '0532 100 0003', exp: 18 },
      { id: 'doc_elif', userId: null, deptId: 'dept_nor', title: 'Uzm. Dr.', first: 'Elif', last: 'Arslan', spec: 'Nöroloji', email: 'dr.elif@hastane.com', phone: '0532 100 0004', exp: 9 },
    ];
    const insertDoc = hbysDb.db.prepare(
      `INSERT INTO doctors (id, user_id, department_id, title, first_name, last_name, specialization, phone, email, experience_years, aktif, working_hours_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (const d of doctors) {
      insertDoc.run(d.id, d.userId, d.deptId, d.title, d.first, d.last, d.spec, d.phone, d.email, d.exp, defaultHours);
    }

    const patients = [
      {
        id: 'pat_deniz',
        userId: 'usr_hasta_deniz',
        tc: '10000000146',
        first: 'Deniz',
        last: 'Öztürk',
        birth: '1991-06-14',
        gender: 'Kadın',
        phone: '0532 555 0101',
        email: 'deniz.ozturk@hastane.com',
        addr: 'Çankaya, Ankara',
        blood: 'A+',
        insType: 'SGK',
        insCo: null,
        insNo: 'SGK-SYN-001',
        allergies: '["Penisilin"]',
        chronic: '["Hipertansiyon"]',
        notes: 'Sentetik demo hasta kaydı',
      },
      {
        id: 'pat_kerem',
        userId: null,
        tc: '20000000238',
        first: 'Kerem',
        last: 'Aydın',
        birth: '1984-03-22',
        gender: 'Erkek',
        phone: '0533 555 0102',
        email: 'kerem.aydin@ornek.test',
        addr: 'Kadıköy, İstanbul',
        blood: 'B+',
        insType: 'Özel',
        insCo: 'Örnek Sağlık Sigorta',
        insNo: 'OZL-SYN-002',
        allergies: '[]',
        chronic: '["Tip 2 Diyabet"]',
        notes: 'Sentetik demo hasta kaydı',
      },
      {
        id: 'pat_seda',
        userId: null,
        tc: '30000000320',
        first: 'Seda',
        last: 'Korkmaz',
        birth: '1978-11-05',
        gender: 'Kadın',
        phone: '0534 555 0103',
        email: 'seda.korkmaz@ornek.test',
        addr: 'Karşıyaka, İzmir',
        blood: 'O+',
        insType: 'Yok',
        insCo: null,
        insNo: null,
        allergies: '["Polen"]',
        chronic: '[]',
        notes: 'Sentetik demo hasta kaydı',
      },
    ];
    const insertPat = hbysDb.db.prepare(
      `INSERT INTO patients (id, user_id, tc_kimlik, first_name, last_name, birth_date, gender, phone, email, address, blood_type, insurance_type, insurance_company, insurance_no, allergies_json, chronic_conditions_json, notes, aktif, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    for (const p of patients) {
      insertPat.run(
        p.id, p.userId, p.tc, p.first, p.last, p.birth, p.gender, p.phone, p.email, p.addr, p.blood,
        p.insType, p.insCo, p.insNo, p.allergies, p.chronic, p.notes, now, now
      );
    }

    const insertAppt = hbysDb.db.prepare(
      `INSERT INTO appointments (id, patient_id, doctor_id, department_id, appointment_date, appointment_time, status, appointment_type, priority, room, complaint, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertAppt.run('apt_1', 'pat_deniz', 'doc_ahmet', 'dept_dah', today, '09:00', 'Bekliyor', 'Kontrol', 'Normal', '101', 'Rutin tansiyon kontrolü', now, now);
    insertAppt.run('apt_2', 'pat_kerem', 'doc_ahmet', 'dept_dah', today, '09:30', 'Bekliyor', 'İlk Muayene', 'Normal', '101', 'Kan şekeri takibi', now, now);
    insertAppt.run('apt_3', 'pat_seda', 'doc_fatma', 'dept_kar', today, '10:00', 'Tamamlandı', 'Kontrol', 'Normal', '202', 'Kardiyoloji kontrolü', now, now);

    const insertExam = hbysDb.db.prepare(
      `INSERT INTO examinations (id, appointment_id, patient_id, doctor_id, department_id, exam_date, complaint, physical_exam, diagnoses_json, treatment, medications_json, notes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tamamlandı', ?, ?)`
    );
    insertExam.run(
      'exm_1', 'apt_3', 'pat_seda', 'doc_fatma', 'dept_kar', now,
      'Kontrol muayenesi', 'TA: 125/80 mmHg, Nabız: 74/dk', '["Rutin Kontrol"]',
      'Yaşam tarzı önerileri', '[]', 'Sentetik geçmiş muayene kaydı', now, now
    );

    const insertOrder = hbysDb.db.prepare(
      `INSERT INTO clinical_orders (id, examination_id, patient_id, doctor_id, department_name, order_type, category, test_name, priority, status, barcode, doctor_note, requested_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertOrder.run('ord_lab_1', null, 'pat_deniz', 'doc_ahmet', 'Dahiliye', 'Laboratuvar', 'Biyokimya', 'HbA1c', 'Normal', 'Onaylandı', 'HBA-SYN-001', 'Sentetik demo tetkik', now, now);
    insertOrder.run('ord_lab_2', null, 'pat_kerem', 'doc_ahmet', 'Dahiliye', 'Laboratuvar', 'Hematoloji', 'Tam Kan Sayımı', 'Normal', 'Bekliyor', 'TKS-SYN-002', 'Rutin kan sayımı', now, now);
    insertOrder.run('ord_rad_1', null, 'pat_seda', 'doc_fatma', 'Kardiyoloji', 'Radyoloji', 'Radyoloji', 'Akciğer Grafisi', 'Normal', 'İstek Verildi', null, 'Sentetik radyoloji istemi', now, now);

    hbysDb.db
      .prepare(
        `INSERT INTO lab_results (id, order_id, patient_id, results_json, doctor_comment, critical_flags_json, reference_range, entered_by_user_id, entered_by_name, approved_by_user_id, approved_by_name, approved_at, status, revision_history_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Onaylandı', '[]', ?, ?)`
      )
      .run(
        'lres_1',
        'ord_lab_1',
        'pat_deniz',
        JSON.stringify([{ parametre: 'HbA1c', deger: 5.6, birim: '%', referansMin: 4.0, referansMax: 6.0, durum: 'Normal' }]),
        'Sentetik demo sonucu (referans aralığında)',
        '[]',
        '4.0-6.0%',
        'usr_lab_ayse',
        'Ayşe Kaya',
        'usr_lab_ayse',
        'Ayşe Kaya',
        now,
        now,
        now
      );

    hbysDb.db
      .prepare(
        `INSERT INTO invoices (id, invoice_no, patient_id, status, total_kurus, insurance_type, insurance_rate, insurance_share_kurus, patient_share_kurus, paid_kurus, remaining_kurus, issued_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('inv_1', 'FTR-2026-001', 'pat_deniz', 'Bekliyor', 39000, 'SGK', 60, 23400, 15600, 0, 15600, now, now);

    const insertInvItem = hbysDb.db.prepare(
      `INSERT INTO invoice_items (id, invoice_id, reference_id, service_code, description, category, quantity, unit_price_kurus, total_kurus, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertInvItem.run('invit_1', 'inv_1', 'seed:muayene:1', 'MUY001', 'Poliklinik Muayenesi', 'Muayene', 1, 25000, 25000, now);
    insertInvItem.run('invit_2', 'inv_1', 'seed:lab:ord_lab_1', 'LAB003', 'HbA1c', 'Test', 1, 14000, 14000, now);

    const insertSup = hbysDb.db.prepare(
      `INSERT INTO suppliers (id, code, name, contact_person, phone, email, address, tax_no, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', ?)`
    );
    insertSup.run('sup_1', 'TED001', 'Medikal Tedarik A.Ş.', 'Ahmet Kaya', '0212 555 1111', 'info@medikaltedarik.test', 'İstanbul', '1234567890', now);
    insertSup.run('sup_2', 'TED002', 'Sağlık Malzeme Ltd.', 'Mehmet Yılmaz', '0312 555 2222', 'info@saglikmalzeme.test', 'Ankara', '0987654321', now);

    const insertStock = hbysDb.db.prepare(
      `INSERT INTO stock_items (id, code, name, category, brand, model, unit, quantity, min_level, max_level, unit_price_kurus, supplier_id, supplier_name, shelf_no, description, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertStock.run('stk_1', 'ILC001', 'Paracetamol 500mg', 'İlaç', 'Atabay', '500mg', 'Kutu', 50, 20, 100, 1250, 'sup_1', 'Medikal Tedarik A.Ş.', 'A1-01', 'Sentetik demo stok', 'Aktif', now, now);
    insertStock.run('stk_2', 'TMM001', 'Steril Eldiven', 'Tıbbi Malzeme', 'Ansell', 'Latex', 'Kutu', 15, 25, 100, 4500, 'sup_2', 'Sağlık Malzeme Ltd.', 'B2-03', 'Kritik seviye demo stok', 'Kritik', now, now);
    insertStock.run('stk_3', 'LAB001', 'Test Tüpü', 'Laboratuvar', 'BD', '5ml', 'Paket', 200, 50, 300, 250, 'sup_1', 'Medikal Tedarik A.Ş.', 'C1-15', 'Kan test tüpü', 'Aktif', now, now);

    hbysDb.db
      .prepare(
        `INSERT INTO stock_movements (id, stock_item_id, movement_type, quantity, previous_quantity, new_quantity, unit_price_kurus, total_kurus, user_id, user_name, description, document_no, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('stkm_1', 'stk_1', 'Giriş', 50, 0, 50, 1250, 62500, 'usr_depo_burak', 'Burak Koç', 'Başlangıç demo stoğu', 'FIS-001', now);

    const insertEmp = hbysDb.db.prepare(
      `INSERT INTO employees (id, sicil_no, first_name, last_name, phone, email, position, department, title, salary_kurus, hire_date, experience_years, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertEmp.run('emp_1', 'HB001', 'Dr. Ahmet', 'Yılmaz', '0532 100 0001', 'dr.ahmet@hastane.com', 'Doktor', 'Dahiliye', 'Uzman Doktor', 8500000, '2020-01-15', 14, 'Aktif', now, now);
    insertEmp.run('emp_2', 'HB002', 'Zeynep', 'Arslan', '0532 100 0005', 'zeynep.arslan@hastane.com', 'Hemşire', 'Poliklinik', 'Başhemşire', 4200000, '2019-03-10', 10, 'Aktif', now, now);
    insertEmp.run('emp_3', 'HB003', 'Ayşe', 'Kaya', '0532 100 0002', 'ayse.kaya@hastane.com', 'Laborant', 'Laboratuvar', 'Kıdemli Laborant', 3600000, '2021-06-01', 6, 'Aktif', now, now);

    hbysDb.db
      .prepare(
        `INSERT INTO leave_requests (id, employee_id, leave_type, start_date, end_date, days, reason, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('lv_1', 'emp_2', 'Yıllık İzin', today, today, 1, 'Sentetik demo izni', 'Bekliyor', now, now);

    hbysDb.db
      .prepare(
        `INSERT INTO shift_schedules (id, employee_id, shift_date, shift_type, start_time, end_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run('shf_1', 'emp_1', today, 'Gündüz', '08:00', '16:00', now);

    hbysDb.db
      .prepare(
        `INSERT INTO audit_logs (id, actor_user_id, actor_name, action, entity_type, entity_id, status, details_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'Başarılı', ?, ?)`
      )
      .run('aud_init', null, 'Sistem', 'DEMO_SEED_INITIALIZED', 'system', 'v1', JSON.stringify({ roles: 12, users: SEED_USERS.length }), now);
  });
}
