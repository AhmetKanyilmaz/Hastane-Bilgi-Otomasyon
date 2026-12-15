export type UserRole =
  | 'admin'
  | 'doktor'
  | 'hemsire'
  | 'laborant'
  | 'radyoloji_teknisyeni'
  | 'mali_personel'
  | 'sekreter'
  | 'eczaci'
  | 'hasta';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  roles?: UserRole[];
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
