import { User, UserRole } from '../../models/user.model';

export type { UserRole };

export type Permission =
  | 'hasta:read'
  | 'hasta:write'
  | 'randevu:manage'
  | 'muayene:write'
  | 'istem:create'
  | 'lab:process'
  | 'lab:approve'
  | 'radyoloji:process'
  | 'radyoloji:approve'
  | 'fatura:manage'
  | 'stok:manage'
  | 'ik:manage'
  | 'rapor:view'
  | 'admin:manage';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Sistem Yöneticisi',
  doktor: 'Doktor',
  hemsire: 'Hemşire',
  laborant: 'Laborant',
  radyoloji_teknisyeni: 'Radyoloji Teknisyeni',
  mali_personel: 'Mali Personel',
  sekreter: 'Hasta Kabul / Sekreter',
  eczaci: 'Eczacı / Stok Sorumlusu',
  hasta: 'Hasta',
};

export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  admin: '/dashboard',
  doktor: '/doktor-ekrani',
  hemsire: '/hastalar',
  laborant: '/laborant-ekrani',
  radyoloji_teknisyeni: '/radyoloji',
  mali_personel: '/mali-isler',
  sekreter: '/randevular',
  eczaci: '/stok-yonetimi',
  hasta: '/doktor-randevu',
};

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'hasta:read',
    'hasta:write',
    'randevu:manage',
    'muayene:write',
    'istem:create',
    'lab:process',
    'lab:approve',
    'radyoloji:process',
    'radyoloji:approve',
    'fatura:manage',
    'stok:manage',
    'ik:manage',
    'rapor:view',
    'admin:manage',
  ],
  doktor: ['hasta:read', 'hasta:write', 'randevu:manage', 'muayene:write', 'istem:create', 'rapor:view'],
  hemsire: ['hasta:read', 'randevu:manage', 'istem:create'],
  laborant: ['lab:process', 'lab:approve'],
  radyoloji_teknisyeni: ['radyoloji:process', 'radyoloji:approve'],
  mali_personel: ['fatura:manage', 'stok:manage', 'rapor:view'],
  sekreter: ['hasta:read', 'hasta:write', 'randevu:manage'],
  eczaci: ['stok:manage'],
  hasta: ['randevu:manage'],
};

export const ROUTE_ROLES = {
  dashboard: ['admin', 'doktor', 'hemsire', 'laborant', 'radyoloji_teknisyeni', 'mali_personel', 'sekreter', 'eczaci'] as UserRole[],
  hastalar: ['admin', 'doktor', 'hemsire', 'sekreter'] as UserRole[],
  poliklinik: ['admin', 'doktor', 'hemsire', 'sekreter'] as UserRole[],
  randevular: ['admin', 'doktor', 'hemsire', 'sekreter', 'hasta'] as UserRole[],
  doktorRandevu: ['admin', 'doktor', 'sekreter', 'hasta'] as UserRole[],
  doktorEkrani: ['admin', 'doktor'] as UserRole[],
  laboratuvar: ['admin', 'doktor', 'hemsire', 'laborant'] as UserRole[],
  laborantEkrani: ['admin', 'laborant'] as UserRole[],
  radyoloji: ['admin', 'doktor', 'laborant', 'radyoloji_teknisyeni'] as UserRole[],
  maliIsler: ['admin', 'mali_personel'] as UserRole[],
  muhasebeEkrani: ['admin', 'mali_personel'] as UserRole[],
  insanKaynaklari: ['admin'] as UserRole[],
  stokYonetimi: ['admin', 'mali_personel', 'eczaci'] as UserRole[],
  raporlama: ['admin', 'doktor', 'mali_personel'] as UserRole[],
} as const;

export function isValidUserRole(role: unknown): role is UserRole {
  return typeof role === 'string' && role in ROLE_LABELS;
}

export function getEffectiveRoles(user: User | null | undefined): UserRole[] {
  if (!user) return [];
  const extras = Array.isArray(user.roles) ? user.roles.filter(isValidUserRole) : [];
  return Array.from(new Set([user.role, ...extras]));
}
