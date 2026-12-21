import { loadConfig } from '../config.js';
import { HbysDatabase } from '../db/database.js';
import { runMigrations } from '../db/migrations.js';
import { bootstrapAdminUser } from '../db/seed.js';

/**
 * Safe local CLI for bootstrapping the initial admin user without demo credentials.
 * Usage:
 *   ADMIN_NAME="Sistem Yöneticisi" ADMIN_EMAIL="admin@kurum.local" ADMIN_PASSWORD="<strong-12+-char-pw>" npm run bootstrap:admin
 */
const config = loadConfig();
const name = process.env['ADMIN_NAME'] || 'Sistem Yöneticisi';
const email = process.env['ADMIN_EMAIL'] || '';
const password = process.env['ADMIN_PASSWORD'] || '';

if (!email || !password) {
  console.error('ERROR: ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
  process.exit(1);
}

const db = new HbysDatabase(config.dbPath);
try {
  runMigrations(db);
  const created = bootstrapAdminUser(db, { name, email, password });
  console.log(`Initial admin account created: ${created.email} (id=${created.id})`);
} finally {
  db.close();
}
