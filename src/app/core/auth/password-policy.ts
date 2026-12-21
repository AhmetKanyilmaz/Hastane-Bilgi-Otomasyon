export const MIN_SERVER_PASSWORD_LENGTH = 12;

export const FORBIDDEN_DEMO_PASSWORDS = new Set([
  '123456',
  'HbysDemo!2026',
  'HbysTemp!2026',
  'admin',
  'password',
  'REPLACE_BEFORE_LOCAL_SEED',
]);

export function validateServerPassword(password: string, confirmPassword?: string): string | null {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Sunucu modunda parola zorunludur.';
  }
  if (password.length < MIN_SERVER_PASSWORD_LENGTH) {
    return `Parola en az ${MIN_SERVER_PASSWORD_LENGTH} karakter olmalıdır.`;
  }
  if (FORBIDDEN_DEMO_PASSWORDS.has(password)) {
    return 'Varsayılan veya bilinen demo parolaları kullanılamaz.';
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return 'Parola ve parola doğrulama alanları eşleşmiyor.';
  }
  return null;
}
