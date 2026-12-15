import { BuiltInRole, User, UserRole } from '../../models/user.model';

export type { BuiltInRole, UserRole };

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
  | 'rapor:export'
  | 'admin:manage';

export const ALL_PERMISSIONS: { key: Permission; label: string }[] = [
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

export const ROLE_LABELS: Record<BuiltInRole, string> = {
  admin: 'Sistem Yöneticisi',
  hastane_yoneticisi: 'Hastane Yöneticisi',
  doktor: 'Doktor',
  hemsire: 'Hemşire',
  laborant: 'Laborant',
  radyoloji_teknisyeni: 'Radyoloji Teknisyeni',
  mali_personel: 'Mali Personel',
  ik_personeli: 'İK Personeli',
  depo_sorumlusu: 'Depo Sorumlusu',
  sekreter: 'Hasta Kabul / Sekreter',
  eczaci: 'Eczacı / Stok Sorumlusu',
  hasta: 'Hasta',
};

export const ROLE_DEFAULT_ROUTES: Record<BuiltInRole, string> = {
  admin: '/dashboard',
  hastane_yoneticisi: '/dashboard',
  doktor: '/doktor-ekrani',
  hemsire: '/hastalar',
  laborant: '/laborant-ekrani',
  radyoloji_teknisyeni: '/radyoloji',
  mali_personel: '/mali-isler',
  ik_personeli: '/insan-kaynaklari',
  depo_sorumlusu: '/stok-yonetimi',
  sekreter: '/randevular',
  eczaci: '/stok-yonetimi',
  hasta: '/doktor-randevu',
};

export const ROLE_PERMISSIONS: Record<BuiltInRole, Permission[]> = {
  admin: ['admin:manage', 'fatura:manage', 'stok:manage', 'ik:manage', 'rapor:view', 'rapor:export'],
  hastane_yoneticisi: ['fatura:manage', 'stok:manage', 'ik:manage', 'rapor:view', 'rapor:export'],
  doktor: ['hasta:read', 'hasta:write', 'randevu:manage', 'muayene:write', 'istem:create', 'rapor:view', 'rapor:export'],
  hemsire: ['hasta:read', 'randevu:manage', 'istem:create'],
  laborant: ['lab:process', 'lab:approve'],
  radyoloji_teknisyeni: ['radyoloji:process', 'radyoloji:approve'],
  mali_personel: ['fatura:manage', 'stok:manage', 'rapor:view', 'rapor:export'],
  ik_personeli: ['ik:manage'],
  depo_sorumlusu: ['stok:manage'],
  sekreter: ['hasta:read', 'hasta:write', 'randevu:manage'],
  eczaci: ['stok:manage'],
  hasta: ['randevu:manage'],
};

export const ROUTE_ROLES = {
  dashboard: [
    'admin',
    'hastane_yoneticisi',
    'doktor',
    'hemsire',
    'laborant',
    'radyoloji_teknisyeni',
    'mali_personel',
    'ik_personeli',
    'depo_sorumlusu',
    'sekreter',
    'eczaci',
  ] as UserRole[],
  hastalar: ['doktor', 'hemsire', 'sekreter'] as UserRole[],
  poliklinik: ['doktor', 'hemsire', 'sekreter'] as UserRole[],
  randevular: ['doktor', 'hemsire', 'sekreter', 'hasta'] as UserRole[],
  doktorRandevu: ['doktor', 'sekreter', 'hasta'] as UserRole[],
  doktorEkrani: ['doktor'] as UserRole[],
  laboratuvar: ['doktor', 'hemsire', 'laborant'] as UserRole[],
  laborantEkrani: ['laborant'] as UserRole[],
  radyoloji: ['doktor', 'laborant', 'radyoloji_teknisyeni'] as UserRole[],
  maliIsler: ['admin', 'hastane_yoneticisi', 'mali_personel'] as UserRole[],
  muhasebeEkrani: ['admin', 'hastane_yoneticisi', 'mali_personel'] as UserRole[],
  insanKaynaklari: ['admin', 'hastane_yoneticisi', 'ik_personeli'] as UserRole[],
  stokYonetimi: ['admin', 'hastane_yoneticisi', 'mali_personel', 'depo_sorumlusu', 'eczaci'] as UserRole[],
  raporlama: ['admin', 'hastane_yoneticisi', 'doktor', 'mali_personel'] as UserRole[],
} as const;

export const ROUTE_REQUIRED_PERMISSIONS: Record<string, Permission[]> = {
  '/hastalar': ['hasta:read'],
  '/poliklinik': ['hasta:read', 'randevu:manage'],
  '/randevular': ['randevu:manage'],
  '/doktor-randevu': ['randevu:manage'],
  '/doktor-ekrani': ['muayene:write'],
  '/laboratuvar': ['lab:process', 'istem:create'],
  '/laborant-ekrani': ['lab:process'],
  '/radyoloji': ['radyoloji:process', 'istem:create'],
  '/mali-isler': ['fatura:manage'],
  '/muhasebe-ekrani': ['fatura:manage'],
  '/insan-kaynaklari': ['ik:manage'],
  '/stok-yonetimi': ['stok:manage'],
  '/raporlama': ['rapor:view'],
};

export interface RoleDefinition {
  id: UserRole;
  label: string;
  defaultRoute: string;
  permissions: Permission[];
  isSystem?: boolean;
}

export function isValidUserRole(role: unknown): role is UserRole {
  return typeof role === 'string' && role.trim().length > 0;
}

export function getEffectiveRoles(user: User | null | undefined): UserRole[] {
  if (!user) return [];
  const extras = Array.isArray(user.roles) ? user.roles.filter(isValidUserRole) : [];
  return Array.from(new Set([user.role, ...extras]));
}
