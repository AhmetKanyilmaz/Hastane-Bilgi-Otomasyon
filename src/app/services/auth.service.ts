import { Injectable, signal, computed, Inject, PLATFORM_ID } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { User, LoginRequest, AuthResponse } from '../models/user.model';
import { isPlatformBrowser } from '@angular/common';
import {
  BuiltInRole,
  UserRole,
  Permission,
  RoleDefinition,
  ROLE_LABELS,
  ROLE_DEFAULT_ROUTES,
  ROLE_PERMISSIONS,
  ROUTE_REQUIRED_PERMISSIONS,
  isValidUserRole,
  getEffectiveRoles,
} from '../core/auth/rbac.config';

export interface AdminAuditLog {
  id: string;
  timestamp: Date;
  actor: string;
  action: string;
  target: string;
  status: 'Başarılı' | 'Engellendi';
}

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  public currentUser = signal<User | null>(null);
  public isLoggedIn = computed(() => this.currentUser() !== null);

  private initialUsers: User[] = [
    { id: '1', name: 'Dr. Ahmet Yılmaz', role: 'doktor', aktif: true, email: 'dr.ahmet@hastane.com', department: 'Dahiliye', specialization: 'İç Hastalıkları' },
    { id: '2', name: 'Ayşe Kaya', role: 'laborant', aktif: true, email: 'ayse.kaya@hastane.com', department: 'Laboratuvar' },
    { id: '3', name: 'Mehmet Demir', role: 'mali_personel', aktif: true, email: 'mehmet.demir@hastane.com', department: 'Mali İşler' },
    { id: '4', name: 'Admin User', role: 'admin', aktif: true, email: 'admin@hastane.com', department: 'Bilgi İşlem' },
    { id: '5', name: 'Zeynep Arslan', role: 'hemsire', aktif: true, email: 'zeynep.arslan@hastane.com', department: 'Poliklinik Hemşireliği' },
    { id: '6', name: 'Caner Yıldız', role: 'radyoloji_teknisyeni', aktif: true, email: 'caner.yildiz@hastane.com', department: 'Radyoloji' },
    { id: '7', name: 'Elif Şahin', role: 'sekreter', aktif: true, email: 'elif.sahin@hastane.com', department: 'Hasta Kabul' },
    { id: '8', name: 'Ecz. Murat Aydın', role: 'eczaci', aktif: true, email: 'murat.aydin@hastane.com', department: 'Eczane ve Stok' },
    { id: '9', name: 'Deniz Öztürk', role: 'hasta', aktif: true, email: 'deniz.ozturk@hastane.com', department: 'Hasta Portalı' },
    { id: '10', name: 'Selim Karahan', role: 'hastane_yoneticisi', aktif: true, email: 'selim.karahan@hastane.com', department: 'Başhekimlik / Yönetim' },
    { id: '11', name: 'Gamze Çelik', role: 'ik_personeli', aktif: true, email: 'gamze.celik@hastane.com', department: 'İnsan Kaynakları' },
    { id: '12', name: 'Burak Koç', role: 'depo_sorumlusu', aktif: true, email: 'burak.koc@hastane.com', department: 'Merkez Depo' },
  ];

  public usersSignal = signal<User[]>([...this.initialUsers]);

  private buildInitialRoles(): Record<string, RoleDefinition> {
    const map: Record<string, RoleDefinition> = {};
    (Object.keys(ROLE_LABELS) as BuiltInRole[]).forEach((key) => {
      map[key] = {
        id: key,
        label: ROLE_LABELS[key],
        defaultRoute: ROLE_DEFAULT_ROUTES[key],
        permissions: [...ROLE_PERMISSIONS[key]],
        isSystem: true,
      };
    });
    return map;
  }

  public rolesSignal = signal<Record<string, RoleDefinition>>(this.buildInitialRoles());
  public auditLogs = signal<AdminAuditLog[]>([
    {
      id: 'log-init-1',
      timestamp: new Date(),
      actor: 'Sistem',
      action: 'RBAC Başlatıldı',
      target: '12 Rol • İşlem Bazlı İzin Matrisi',
      status: 'Başarılı',
    },
  ]);

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.loadUserFromStorage();
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    const user = this.usersSignal().find((u) => u.email === credentials.email);

    if (!user || credentials.password !== '123456') {
      return throwError(() => new Error('Invalid credentials'));
    }

    if (user.aktif === false) {
      return throwError(() => new Error('Hesabınız pasif durumdadır.'));
    }

    const response: AuthResponse = {
      user,
      token: 'mock-jwt-token',
      expiresIn: 3600,
    };
    this.setCurrentUser(user);
    return of(response);
  }

  logout(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('currentUser');
    }
    this.currentUser.set(null);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  getDemoUsers(): User[] {
    return [...this.usersSignal()];
  }

  getRoleDefinitions(): RoleDefinition[] {
    return Object.values(this.rolesSignal());
  }

  isAuthenticated(): boolean {
    return this.currentUserSubject.value !== null;
  }

  getUserRoles(user: User | null = this.getCurrentUser()): UserRole[] {
    return getEffectiveRoles(user);
  }

  hasRole(roleOrRoles: string | string[]): boolean {
    const effectiveRoles = this.getUserRoles();
    if (effectiveRoles.length === 0) return false;

    if (Array.isArray(roleOrRoles)) {
      return roleOrRoles.some((r) => effectiveRoles.includes(r as UserRole));
    }
    return effectiveRoles.includes(roleOrRoles as UserRole);
  }

  getUserPermissions(user: User | null = this.getCurrentUser()): Permission[] {
    const roles = this.getUserRoles(user);
    const roleMap = this.rolesSignal();
    const perms = roles.flatMap((role) => roleMap[role]?.permissions ?? []);
    return Array.from(new Set(perms));
  }

  hasPermission(permissionOrPermissions: Permission | Permission[]): boolean {
    const perms = this.getUserPermissions();
    if (perms.length === 0) return false;

    if (Array.isArray(permissionOrPermissions)) {
      return permissionOrPermissions.some((p) => perms.includes(p));
    }
    return perms.includes(permissionOrPermissions);
  }

  canAccessRoute(routePath: string, user: User | null = this.getCurrentUser()): boolean {
    const roles = this.getUserRoles(user);
    if (roles.length === 0) return false;

    const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
    if (normalized === '/dashboard') {
      return roles.some((r) => r !== 'hasta');
    }

    const requiredPerms = ROUTE_REQUIRED_PERMISSIONS[normalized];
    if (!requiredPerms || requiredPerms.length === 0) {
      return true;
    }

    const userPerms = this.getUserPermissions(user);
    return requiredPerms.some((p) => userPerms.includes(p));
  }

  getDefaultRouteForRole(role?: UserRole): string {
    const activeRole = role ?? this.getCurrentUser()?.role;
    if (!activeRole) return '/login';
    return this.rolesSignal()[activeRole]?.defaultRoute ?? '/dashboard';
  }

  getRoleDisplayName(role?: string): string {
    if (!role) return '';
    return this.rolesSignal()[role]?.label ?? (ROLE_LABELS[role as BuiltInRole] || role);
  }

  // --- Admin User & Role CRUD (In-Memory Demo) ---

  createUser(input: {
    name: string;
    email: string;
    department: string;
    role: UserRole;
    roles?: UserRole[];
    aktif?: boolean;
  }): AdminActionResult {
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim() || !email) {
      return { ok: false, error: 'Ad ve e-posta zorunludur.' };
    }
    if (this.usersSignal().some((u) => (u.email || '').toLowerCase() === email)) {
      return { ok: false, error: 'Bu e-posta adresi zaten kayıtlı.' };
    }

    const extras = (input.roles ?? []).filter((r) => r !== input.role);
    const created: User = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: input.name.trim(),
      email,
      department: input.department.trim() || 'Genel',
      role: input.role,
      roles: extras.length > 0 ? extras : undefined,
      aktif: input.aktif ?? true,
    };

    this.usersSignal.update((list) => [created, ...list]);
    this.recordAudit('Kullanıcı Eklendi', `${created.name} (${this.getRoleDisplayName(created.role)})`, 'Başarılı');
    return { ok: true };
  }

  updateUser(
    id: string,
    patch: {
      name?: string;
      email?: string;
      department?: string;
      role?: UserRole;
      roles?: UserRole[];
      aktif?: boolean;
    }
  ): AdminActionResult {
    const existing = this.usersSignal().find((u) => u.id === id);
    if (!existing) {
      return { ok: false, error: 'Kullanıcı bulunamadı.' };
    }

    const nextRole = patch.role ?? existing.role;
    const nextExtras = (patch.roles ?? existing.roles ?? []).filter((r) => r !== nextRole);
    const nextAktif = patch.aktif ?? existing.aktif ?? true;

    const hadAdmin = getEffectiveRoles(existing).includes('admin');
    const willHaveAdmin = [nextRole, ...nextExtras].includes('admin');

    if (hadAdmin && (!willHaveAdmin || !nextAktif)) {
      const otherActiveAdmins = this.usersSignal().filter(
        (u) => u.id !== id && u.aktif !== false && getEffectiveRoles(u).includes('admin')
      );
      if (otherActiveAdmins.length === 0) {
        const msg = 'Son aktif sistem yöneticisi pasifleştirilemez veya yetkisi kaldırılamaz.';
        this.recordAudit('Admin Koruması', existing.name, 'Engellendi');
        return { ok: false, error: msg };
      }
    }

    const updated: User = {
      ...existing,
      name: patch.name?.trim() || existing.name,
      email: patch.email?.trim().toLowerCase() || existing.email,
      department: patch.department?.trim() ?? existing.department,
      role: nextRole,
      roles: nextExtras.length > 0 ? nextExtras : undefined,
      aktif: nextAktif,
    };

    this.usersSignal.update((list) => list.map((u) => (u.id === id ? updated : u)));
    if (this.currentUser()?.id === id) {
      this.setCurrentUser(updated);
    }
    this.recordAudit('Kullanıcı Güncellendi', `${updated.name} (${updated.aktif ? 'Aktif' : 'Pasif'})`, 'Başarılı');
    return { ok: true };
  }

  toggleUserActive(id: string): AdminActionResult {
    const existing = this.usersSignal().find((u) => u.id === id);
    if (!existing) return { ok: false, error: 'Kullanıcı bulunamadı.' };
    return this.updateUser(id, { aktif: existing.aktif === false });
  }

  createRole(input: {
    id: string;
    label: string;
    defaultRoute: string;
    permissions: Permission[];
  }): AdminActionResult {
    const id = input.id.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!id || !input.label.trim()) {
      return { ok: false, error: 'Rol kodu ve adı zorunludur.' };
    }
    if (this.rolesSignal()[id]) {
      return { ok: false, error: 'Bu rol kodu zaten mevcut.' };
    }

    const def: RoleDefinition = {
      id,
      label: input.label.trim(),
      defaultRoute: input.defaultRoute || '/dashboard',
      permissions: Array.from(new Set(input.permissions)),
      isSystem: false,
    };

    this.rolesSignal.update((map) => ({ ...map, [id]: def }));
    this.recordAudit('Rol Oluşturuldu', `${def.label} (${def.permissions.length} izin)`, 'Başarılı');
    return { ok: true };
  }

  updateRole(
    roleId: string,
    patch: { label?: string; defaultRoute?: string; permissions?: Permission[] }
  ): AdminActionResult {
    const existing = this.rolesSignal()[roleId];
    if (!existing) {
      return { ok: false, error: 'Rol bulunamadı.' };
    }

    let nextPerms = patch.permissions ? Array.from(new Set(patch.permissions)) : existing.permissions;
    if (roleId === 'admin' && !nextPerms.includes('admin:manage')) {
      nextPerms = ['admin:manage', ...nextPerms];
    }

    const updated: RoleDefinition = {
      ...existing,
      label: patch.label?.trim() || existing.label,
      defaultRoute: patch.defaultRoute || existing.defaultRoute,
      permissions: nextPerms,
    };

    this.rolesSignal.update((map) => ({ ...map, [roleId]: updated }));
    this.recordAudit('Rol Güncellendi', `${updated.label} (${updated.permissions.length} izin)`, 'Başarılı');
    return { ok: true };
  }

  private recordAudit(action: string, target: string, status: 'Başarılı' | 'Engellendi'): void {
    const actor = this.currentUser()?.name || 'Sistem';
    this.auditLogs.update((logs) => [
      { id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`, timestamp: new Date(), actor, action, target, status },
      ...logs.slice(0, 29),
    ]);
  }

  private setCurrentUser(user: User): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('currentUser', JSON.stringify(user));
    }
    this.currentUser.set(user);
    this.currentUserSubject.next(user);
  }

  private loadUserFromStorage(): void {
    if (isPlatformBrowser(this.platformId)) {
      const userJson = localStorage.getItem('currentUser');
      if (userJson) {
        try {
          const user = JSON.parse(userJson);
          if (user && typeof user.id === 'string' && typeof user.name === 'string' && isValidUserRole(user.role)) {
            this.currentUser.set(user);
            this.currentUserSubject.next(user);
          } else {
            localStorage.removeItem('currentUser');
          }
        } catch (error) {
          console.error('Error parsing user from storage:', error);
          localStorage.removeItem('currentUser');
        }
      }
    }
  }
}
