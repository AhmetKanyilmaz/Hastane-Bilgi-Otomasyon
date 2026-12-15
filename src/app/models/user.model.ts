export type BuiltInRole =
  | 'admin'
  | 'hastane_yoneticisi'
  | 'doktor'
  | 'hemsire'
  | 'laborant'
  | 'radyoloji_teknisyeni'
  | 'mali_personel'
  | 'ik_personeli'
  | 'depo_sorumlusu'
  | 'sekreter'
  | 'eczaci'
  | 'hasta';

export type UserRole = BuiltInRole | (string & {});

export interface User {
  id: string;
  name: string;
  role: UserRole;
  roles?: UserRole[];
  aktif?: boolean;
  email?: string;
  phone?: string;
  department?: string;
  specialization?: string;
  avatar?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  expiresIn: number;
}
