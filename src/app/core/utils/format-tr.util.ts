/**
 * Shared Turkish locale formatting, masking, and Europe/Istanbul date/time utilities.
 */

export function maskTcKimlik(tc?: string | null): string {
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

export function toIstanbulIsoDate(value: Date | string): string {
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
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

export function getTurkishDayName(value: Date | string): string {
  const iso = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : toIstanbulIsoDate(value);
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  return days[utc.getUTCDay()];
}

export function timeToMinutes(hhmm: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((hhmm || '').trim());
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formats a numeric value using tr-TR conventions:
 * 25000 -> "25.000", 25000.5 -> "25.000,50" (when decimals requested or present).
 */
export function formatTrNumber(value: number | null | undefined, fractionDigits?: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const hasFraction = Math.abs(value % 1) > 1e-9;
  const minFrac = fractionDigits !== undefined ? fractionDigits : hasFraction ? 2 : 0;
  const maxFrac = fractionDigits !== undefined ? fractionDigits : 2;
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(value);
}

/**
 * Formats a numeric TRY amount: 25000.5 -> "₺25.000,50"
 */
export function formatTrCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '₺0,00';
  return `₺${formatTrNumber(value, 2)}`;
}

/**
 * Formats kuruş integer amount directly as TRY currency string.
 */
export function formatKurusAsCurrency(kurus: number | null | undefined): string {
  if (kurus === null || kurus === undefined || !Number.isFinite(kurus)) return '₺0,00';
  return formatTrCurrency(kurus / 100);
}

/**
 * Converts a numeric TRY amount safely to integer kuruş.
 */
export function tryToKurus(amountTry: number): number {
  if (!Number.isFinite(amountTry)) return NaN;
  return Math.round(amountTry * 100);
}

/**
 * Parses Turkish-formatted or pasted numeric strings cleanly into a JS number.
 * - Live typing mode: dots are ALWAYS thousands separators; only comma is decimal separator.
 * - Paste mode: supports "25.000,50", "25000,50", "25000.50", "₺25.000,50", "25.000".
 */
export function parseTrNumber(raw: string, mode: 'typing' | 'paste' = 'typing'): number | null {
  const cleaned = (raw || '')
    .replace(/[₺\s]/g, '')
    .replace(/TRY/gi, '')
    .trim();
  if (!cleaned) return null;

  if (mode === 'typing') {
    // Strip existing thousands dots; comma is the sole decimal separator during live typing
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    if (!/^-?\d*(\.\d*)?$/.test(normalized) || normalized === '-' || normalized === '.') {
      return null;
    }
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  // Paste mode:
  // Case 1: Both '.' and ',' present -> last separator is decimal
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized = cleaned;
  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    normalized = cleaned.replace(',', '.');
  } else if (lastDot !== -1) {
    // Distinguish "25.000" (thousands) vs "25000.50" (decimal)
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3)) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Formats a live-typed Turkish number string while preserving trailing comma / decimal digits.
 * E.g. "25000" -> "25.000", "25.000,5" -> "25.000,5", "25.000,50" -> "25.000,50"
 */
export function formatLiveTrInput(raw: string): { display: string; numericValue: number | null } {
  const stripped = (raw || '').replace(/[^\d,]/g, '');
  if (!stripped) {
    return { display: '', numericValue: null };
  }
  const firstComma = stripped.indexOf(',');
  let intPart = firstComma === -1 ? stripped : stripped.slice(0, firstComma);
  const decPart = firstComma === -1 ? null : stripped.slice(firstComma + 1).replace(/,/g, '').slice(0, 2);

  intPart = intPart.replace(/^0+(?=\d)/, '') || (decPart !== null ? '0' : '');
  const formattedInt = intPart ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';

  const display = decPart !== null ? `${formattedInt},${decPart}` : formattedInt;
  const numericValue = parseTrNumber(display, 'typing');
  return { display, numericValue };
}

export function generateSecureId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
