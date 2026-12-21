import { HbysDatabase } from './database.js';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_hbys_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        primary_role TEXT NOT NULL,
        department TEXT NOT NULL DEFAULT 'Genel',
        specialization TEXT,
        phone TEXT,
        aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS roles (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        default_route TEXT NOT NULL,
        is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS permissions (
        key TEXT PRIMARY KEY,
        label TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id TEXT NOT NULL,
        permission_key TEXT NOT NULL,
        PRIMARY KEY (role_id, permission_key),
        FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
        FOREIGN KEY (permission_key) REFERENCES permissions(key) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS user_roles (
        user_id TEXT NOT NULL,
        role_id TEXT NOT NULL,
        PRIMARY KEY (user_id, role_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        csrf_token TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS departments (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL DEFAULT 'Dahili Tıp',
        color TEXT NOT NULL DEFAULT '#0ea5a4',
        aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1))
      );

      CREATE TABLE IF NOT EXISTS doctors (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE,
        department_id TEXT NOT NULL,
        title TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        specialization TEXT NOT NULL,
        phone TEXT,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        experience_years INTEGER NOT NULL DEFAULT 5 CHECK (experience_years >= 0),
        aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
        working_hours_json TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_doctors_dept ON doctors(department_id);

      CREATE TABLE IF NOT EXISTS patients (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE,
        tc_kimlik TEXT NOT NULL UNIQUE,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        birth_date TEXT NOT NULL,
        gender TEXT NOT NULL CHECK (gender IN ('Erkek', 'Kadın')),
        phone TEXT NOT NULL,
        email TEXT,
        address TEXT,
        blood_type TEXT,
        insurance_type TEXT NOT NULL DEFAULT 'SGK' CHECK (insurance_type IN ('SGK', 'Özel', 'Yok')),
        insurance_company TEXT,
        insurance_no TEXT,
        allergies_json TEXT NOT NULL DEFAULT '[]',
        chronic_conditions_json TEXT NOT NULL DEFAULT '[]',
        emergency_contact_json TEXT,
        notes TEXT,
        aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name);
      CREATE INDEX IF NOT EXISTS idx_patients_aktif ON patients(aktif);

      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        department_id TEXT NOT NULL,
        appointment_date TEXT NOT NULL,
        appointment_time TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('Bekliyor', 'Geldi', 'Devam Ediyor', 'Tamamlandı', 'İptal', 'Gelmedi')),
        appointment_type TEXT NOT NULL DEFAULT 'İlk Muayene',
        priority TEXT NOT NULL DEFAULT 'Normal',
        room TEXT,
        complaint TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
        FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_active_slot
        ON appointments(doctor_id, appointment_date, appointment_time)
        WHERE status != 'İptal';
      CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
      CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);

      CREATE TABLE IF NOT EXISTS examinations (
        id TEXT PRIMARY KEY,
        appointment_id TEXT,
        patient_id TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        department_id TEXT NOT NULL,
        exam_date TEXT NOT NULL,
        complaint TEXT NOT NULL,
        physical_exam TEXT,
        diagnoses_json TEXT NOT NULL DEFAULT '[]',
        treatment TEXT,
        medications_json TEXT NOT NULL DEFAULT '[]',
        follow_up_date TEXT,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'Tamamlandı' CHECK (status IN ('Devam Ediyor', 'Tamamlandı')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
        FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_examinations_patient ON examinations(patient_id);
      CREATE INDEX IF NOT EXISTS idx_examinations_doctor ON examinations(doctor_id);

      CREATE TABLE IF NOT EXISTS clinical_orders (
        id TEXT PRIMARY KEY,
        examination_id TEXT,
        patient_id TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        department_name TEXT NOT NULL,
        order_type TEXT NOT NULL CHECK (order_type IN ('Laboratuvar', 'Radyoloji')),
        category TEXT NOT NULL,
        test_name TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'Normal',
        status TEXT NOT NULL,
        barcode TEXT,
        doctor_note TEXT,
        idempotency_key TEXT UNIQUE,
        requested_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE SET NULL,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
        FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_clinical_orders_patient ON clinical_orders(patient_id);
      CREATE INDEX IF NOT EXISTS idx_clinical_orders_type_status ON clinical_orders(order_type, status);

      CREATE TABLE IF NOT EXISTS lab_results (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        patient_id TEXT NOT NULL,
        results_json TEXT NOT NULL,
        doctor_comment TEXT,
        critical_flags_json TEXT NOT NULL DEFAULT '[]',
        reference_range TEXT,
        entered_by_user_id TEXT NOT NULL,
        entered_by_name TEXT NOT NULL,
        approved_by_user_id TEXT,
        approved_by_name TEXT,
        approved_at TEXT,
        status TEXT NOT NULL CHECK (status IN ('İşlemde', 'Onay Bekliyor', 'Onaylandı', 'Revize Gerekli')),
        revision_history_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (order_id) REFERENCES clinical_orders(id) ON DELETE RESTRICT,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
        FOREIGN KEY (entered_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
        FOREIGN KEY (approved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS radiology_reports (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        patient_id TEXT NOT NULL,
        modality TEXT NOT NULL,
        findings TEXT NOT NULL,
        impression TEXT NOT NULL,
        recommendations TEXT,
        critical_finding INTEGER NOT NULL DEFAULT 0 CHECK (critical_finding IN (0, 1)),
        entered_by_user_id TEXT NOT NULL,
        entered_by_name TEXT NOT NULL,
        approved_by_user_id TEXT,
        approved_by_name TEXT,
        approved_at TEXT,
        approval_status TEXT NOT NULL CHECK (approval_status IN ('Taslak', 'Onaylandı', 'Revizyon Gerekli')),
        revision_history_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (order_id) REFERENCES clinical_orders(id) ON DELETE RESTRICT,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
        FOREIGN KEY (entered_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
        FOREIGN KEY (approved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS service_catalog (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('Muayene', 'Test', 'İlaç', 'Ameliyat', 'Diğer')),
        unit_price_kurus INTEGER NOT NULL CHECK (unit_price_kurus >= 0),
        aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1))
      );

      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        invoice_no TEXT NOT NULL UNIQUE,
        patient_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('Bekliyor', 'Kısmen Ödendi', 'Ödendi', 'İptal')),
        total_kurus INTEGER NOT NULL CHECK (total_kurus >= 0),
        insurance_type TEXT NOT NULL CHECK (insurance_type IN ('SGK', 'Özel', 'Yok')),
        insurance_rate INTEGER NOT NULL DEFAULT 0 CHECK (insurance_rate >= 0 AND insurance_rate <= 100),
        insurance_share_kurus INTEGER NOT NULL DEFAULT 0 CHECK (insurance_share_kurus >= 0),
        patient_share_kurus INTEGER NOT NULL DEFAULT 0 CHECK (patient_share_kurus >= 0),
        paid_kurus INTEGER NOT NULL DEFAULT 0 CHECK (paid_kurus >= 0),
        remaining_kurus INTEGER NOT NULL CHECK (remaining_kurus >= 0),
        notes TEXT,
        issued_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices(patient_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

      CREATE TABLE IF NOT EXISTS invoice_items (
        id TEXT PRIMARY KEY,
        invoice_id TEXT NOT NULL,
        reference_id TEXT UNIQUE,
        service_code TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('Muayene', 'Test', 'İlaç', 'Ameliyat', 'Diğer')),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price_kurus INTEGER NOT NULL CHECK (unit_price_kurus >= 0),
        total_kurus INTEGER NOT NULL CHECK (total_kurus >= 0),
        created_at TEXT NOT NULL,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        invoice_id TEXT NOT NULL,
        amount_kurus INTEGER NOT NULL CHECK (amount_kurus > 0),
        method TEXT NOT NULL CHECK (method IN ('Nakit', 'Kredi Kartı', 'Banka Transferi', 'Sigorta')),
        note TEXT,
        created_by_user_id TEXT NOT NULL,
        created_by_name TEXT NOT NULL,
        paid_at TEXT NOT NULL,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT,
        FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);

      CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        contact_person TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT,
        address TEXT,
        tax_no TEXT,
        status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Pasif')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stock_items (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        brand TEXT,
        model TEXT,
        unit TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 0),
        min_level INTEGER NOT NULL DEFAULT 0 CHECK (min_level >= 0),
        max_level INTEGER NOT NULL DEFAULT 100 CHECK (max_level >= 0),
        unit_price_kurus INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_kurus >= 0),
        expiry_date TEXT,
        supplier_id TEXT,
        supplier_name TEXT,
        shelf_no TEXT,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Pasif', 'Kritik')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS stock_movements (
        id TEXT PRIMARY KEY,
        stock_item_id TEXT NOT NULL,
        movement_type TEXT NOT NULL CHECK (movement_type IN ('Giriş', 'Çıkış', 'Transfer', 'Sayım')),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
        new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
        unit_price_kurus INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_kurus >= 0),
        total_kurus INTEGER NOT NULL DEFAULT 0 CHECK (total_kurus >= 0),
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        description TEXT,
        document_no TEXT,
        idempotency_key TEXT UNIQUE,
        created_at TEXT NOT NULL,
        FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE RESTRICT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON stock_movements(stock_item_id);

      CREATE TABLE IF NOT EXISTS stock_requests (
        id TEXT PRIMARY KEY,
        department TEXT NOT NULL,
        requester_name TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'Bekliyor' CHECK (status IN ('Bekliyor', 'Onaylandı', 'Reddedildi', 'Tamamlandı')),
        items_json TEXT NOT NULL,
        approved_by_name TEXT,
        approved_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS employees (
        id TEXT PRIMARY KEY,
        sicil_no TEXT NOT NULL UNIQUE,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        birth_date TEXT,
        gender TEXT,
        position TEXT NOT NULL,
        department TEXT NOT NULL,
        title TEXT,
        salary_kurus INTEGER NOT NULL DEFAULT 0 CHECK (salary_kurus >= 0),
        hire_date TEXT NOT NULL,
        experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
        status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'İzinli', 'Pasif')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leave_requests (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        leave_type TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        days INTEGER NOT NULL CHECK (days > 0),
        reason TEXT,
        status TEXT NOT NULL DEFAULT 'Bekliyor' CHECK (status IN ('Bekliyor', 'Onaylandı', 'Reddedildi')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (end_date >= start_date),
        FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests(employee_id);

      CREATE TABLE IF NOT EXISTS shift_schedules (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        shift_date TEXT NOT NULL,
        shift_type TEXT NOT NULL CHECK (shift_type IN ('Gündüz', 'Gece', 'Nöbet')),
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT
      );
      CREATE INDEX IF NOT EXISTS idx_shift_schedules_emp_date ON shift_schedules(employee_id, shift_date);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT,
        actor_name TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        status TEXT NOT NULL CHECK (status IN ('Başarılı', 'Engellendi')),
        details_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
    `,
  },
];

export function runMigrations(hbysDb: HbysDatabase): void {
  hbysDb.db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = hbysDb.db.prepare('SELECT version FROM schema_migrations').all();
  const applied = new Set(appliedRows.map((r) => Number(r['version'])));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) {
      continue;
    }
    hbysDb.withTransaction(() => {
      hbysDb.db.exec(migration.sql);
      hbysDb.db
        .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, new Date().toISOString());
    });
  }
}
