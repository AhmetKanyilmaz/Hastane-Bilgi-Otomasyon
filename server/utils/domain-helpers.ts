export const MIN_STRONG_PASSWORD_LENGTH = 12;

export const FORBIDDEN_DEV_PASSWORDS = new Set([
  '123456',
  'HbysDemo!2026',
  'HbysTemp!2026',
  'admin',
  'password',
  'REPLACE_BEFORE_LOCAL_SEED',
]);

export function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < MIN_STRONG_PASSWORD_LENGTH) {
    return `Parola en az ${MIN_STRONG_PASSWORD_LENGTH} karakter olmalıdır.`;
  }
  if (FORBIDDEN_DEV_PASSWORDS.has(password)) {
    return 'Varsayılan veya bilinen demo parolaları kullanılamaz.';
  }
  return null;
}

export function validateTcKimlik(tc: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tc)) return false;
  const digits = tc.split('').map(Number);
  const oddSum = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];
  const evenSum = digits[1] + digits[3] + digits[5] + digits[7];
  const check10 = ((oddSum * 7 - evenSum) % 10 + 10) % 10;
  const check11 = (digits.slice(0, 10).reduce((a, b) => a + b, 0)) % 10;
  return digits[9] === check10 && digits[10] === check11;
}

export function maskTcKimlik(tc: string | null | undefined): string {
  if (!tc || tc.length < 5) return '***********';
  return `${tc.slice(0, 3)}*****${tc.slice(-3)}`;
}

export function todayIstanbulIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function nowIstanbulMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function getTurkishDayName(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  return days[utcDate.getUTCDay()];
}

export function timeToMinutes(hhmm: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isIsoDateValid(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const DEMO_INSURANCE_RULES: Record<'SGK' | 'Özel' | 'Yok', number> = {
  SGK: 60,
  Özel: 80,
  Yok: 0,
};

export function calculateInsuranceSplit(
  totalKurus: number,
  insuranceType: 'SGK' | 'Özel' | 'Yok',
  overrideRate?: number
): { rate: number; insuranceShareKurus: number; patientShareKurus: number } {
  const safeTotal = Math.max(0, Math.round(totalKurus));
  const rate =
    insuranceType === 'Yok'
      ? 0
      : overrideRate !== undefined && Number.isFinite(overrideRate)
        ? Math.min(100, Math.max(0, Math.round(overrideRate)))
        : DEMO_INSURANCE_RULES[insuranceType];
  const insuranceShareKurus = Math.round((safeTotal * rate) / 100);
  const patientShareKurus = safeTotal - insuranceShareKurus;
  return { rate, insuranceShareKurus, patientShareKurus };
}

export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const LAB_STATE_TRANSITIONS: Record<string, string[]> = {
  Bekliyor: ['Örnek Alındı', 'İşlemde', 'İptal'],
  'Örnek Alındı': ['İşlemde', 'İptal'],
  İşlemde: ['Sonuç Girildi', 'İptal'],
  'Sonuç Girildi': ['Onaylandı', 'Revize Gerekli'],
  'Revize Gerekli': ['Sonuç Girildi'],
  Onaylandı: [],
  İptal: [],
};

export const RAD_STATE_TRANSITIONS: Record<string, string[]> = {
  'İstek Verildi': ['Randevu Verildi', 'Çekim Devam Ediyor', 'İptal'],
  'Randevu Verildi': ['Hasta Çağrıldı', 'Çekim Devam Ediyor', 'İptal'],
  'Hasta Çağrıldı': ['Çekim Devam Ediyor', 'İptal'],
  'Çekim Devam Ediyor': ['Çekim Tamamlandı', 'İptal'],
  'Çekim Tamamlandı': ['Rapor Yazılıyor'],
  'Rapor Yazılıyor': ['Rapor Tamamlandı'],
  'Rapor Tamamlandı': ['Teslim Edildi'],
  'Teslim Edildi': [],
  İptal: [],
};
