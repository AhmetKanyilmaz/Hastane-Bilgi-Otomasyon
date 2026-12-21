import { loadConfig } from '../config.js';
import { HbysDatabase, hashPassword } from '../db/database.js';
import { validateStrongPassword } from '../utils/domain-helpers.js';

function main(): void {
  const email = (process.env['TARGET_USER_EMAIL'] || '').trim().toLowerCase();
  const newPassword = process.env['NEW_USER_PASSWORD'] || '';

  if (!email || !newPassword) {
    console.error('HATA: TARGET_USER_EMAIL ve NEW_USER_PASSWORD ortam değişkenleri zorunludur.');
    process.exit(1);
  }

  const pwError = validateStrongPassword(newPassword);
  if (pwError) {
    console.error(`HATA: ${pwError}`);
    process.exit(1);
  }

  const config = loadConfig();
  const hbysDb = new HbysDatabase(config.dbPath);
  try {
    const existing = hbysDb.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (!existing) {
      console.error(`HATA: '${email}' e-posta adresi ile kayıtlı kullanıcı bulunamadı.`);
      process.exit(1);
    }

    const userId = String(existing['id']);
    const now = new Date().toISOString();
    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(hashPassword(newPassword), now, userId);
      hbysDb.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    });

    console.log(`Parola güvenli şekilde sıfırlandı ve aktif oturumlar sonlandırıldı: ${email} (${userId})`);
  } finally {
    hbysDb.close();
  }
}

main();
