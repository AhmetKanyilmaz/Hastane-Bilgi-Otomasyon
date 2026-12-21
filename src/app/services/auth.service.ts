import { Injectable, signal, computed, Inject, PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError, map, tap, catchError, shareReplay } from 'rxjs';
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
import { AppModeService } from '../core/runtime/app-mode.service';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import { validateServerPassword } from '../core/auth/password-policy';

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

interface ServerAuthResponse {
  user: User;
  permissions: Permission[];
  csrfToken: string;
  expiresAt?: string;
}

const DEMO_USERS_KEY = 'auth_users';
const DEMO_ROLES_KEY = 'auth_roles';
const DEMO_AUDIT_KEY = 'auth_audit';
const DEMO_SESSION_KEY = 'auth_current_user_id';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly appMode = inject(AppModeService);
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly apiClient = inject(ApiClientService, { optional: true });

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  public currentUser = signal<User | null>(null);
  public serverPermissionsSignal = signal<Permission[] | null>(null);
  public isLoggedIn = computed(() => this.currentUser() !== null);
  private sessionRestore$: Observable<boolean> | null = null;

  private readonly initialUsers: User[] = [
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

  public usersSignal = signal<User[]>([]);
  public rolesSignal = signal<Record<string, RoleDefinition>>({});
  public auditLogs = signal<AdminAuditLog[]>([]);

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.hydrateFromCurrentMode();
    this.demoRepo.onReset$.subscribe(() => {
      if (this.appMode.isDemoMode()) {
        this.hydrateDemoState();
      }
    });
  }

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

  private buildInitialAuditLogs(): AdminAuditLog[] {
    return [
      {
        id: 'log-init-1',
        timestamp: new Date(),
        actor: 'Sistem',
        action: 'RBAC Başlatıldı',
        target: '12 Rol • İşlem Bazlı İzin Matrisi',
        status: 'Başarılı',
      },
    ];
  }

  public hydrateFromCurrentMode(): void {
    if (this.appMode.isServerMode()) {
      // Server mode: never trust or load localStorage user/role state
      this.usersSignal.set([]);
      this.rolesSignal.set(this.buildInitialRoles());
      this.auditLogs.set([]);
      this.serverPermissionsSignal.set(null);
      this.clearInMemorySession();
      this.restoreServerSession();
      return;
    }
    this.hydrateDemoState();
  }

  private hydrateDemoState(): void {
    this.serverPermissionsSignal.set(null);
    this.usersSignal.set(this.demoRepo.read<User[]>(DEMO_USERS_KEY, () => this.initialUsers.map((u) => ({ ...u }))));
    this.rolesSignal.set(
      this.demoRepo.read<Record<string, RoleDefinition>>(DEMO_ROLES_KEY, () => this.buildInitialRoles())
    );
    this.auditLogs.set(this.demoRepo.read<AdminAuditLog[]>(DEMO_AUDIT_KEY, () => this.buildInitialAuditLogs()));
    this.loadDemoSession();
  }

  public ensureSessionRestored(): Observable<boolean> {
    if (this.isAuthenticated() || this.appMode.isDemoMode() || !isPlatformBrowser(this.platformId) || !this.apiClient) {
      return of(this.isAuthenticated());
    }
    if (!this.sessionRestore$) {
      this.sessionRestore$ = this.apiClient.get<ServerAuthResponse>('/auth/me').pipe(
        tap((res) => {
          this.appMode.clearServerError();
          this.apiClient?.setCsrfToken(res.csrfToken);
          this.serverPermissionsSignal.set(res.permissions);
          this.currentUser.set(res.user);
          this.currentUserSubject.next(res.user);
          this.sessionRestore$ = of(true);
        }),
        map(() => true),
        catchError(() => {
          this.clearInMemorySession();
          return of(false);
        }),
        shareReplay(1)
      );
    }
    return this.sessionRestore$;
  }

  private restoreServerSession(): void {
    if (!isPlatformBrowser(this.platformId) || !this.apiClient) return;
    this.sessionRestore$ = null;
    this.ensureSessionRestored().subscribe();
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    if (this.appMode.isServerMode()) {
      if (!this.apiClient) {
        return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
      }
      return this.apiClient.post<ServerAuthResponse>('/auth/login', credentials).pipe(
        tap((res) => {
          this.appMode.clearServerError();
          this.apiClient?.setCsrfToken(res.csrfToken);
          this.serverPermissionsSignal.set(res.permissions);
          this.currentUser.set(res.user);
          this.currentUserSubject.next(res.user);
          this.sessionRestore$ = of(true);
        }),
        map((res) => ({
          user: res.user,
          token: 'http-only-session-cookie',
          expiresIn: 28800,
        })),
        catchError((err) => throwError(() => err))
      );
    }

    // Demo Mode only (synthetic local data)
    const email = credentials.email.trim().toLowerCase();
    const user = this.usersSignal().find((u) => (u.email || '').toLowerCase() === email);

    if (!user || credentials.password !== '123456') {
      return throwError(() => new Error('Geçersiz e-posta veya şifre.'));
    }

    if (user.aktif === false) {
      return throwError(() => new Error('Hesabınız pasif durumdadır.'));
    }

    const response: AuthResponse = {
      user,
      token: 'demo-local-session',
      expiresIn: 3600,
    };
    this.setDemoCurrentUser(user);
    return of(response);
  }

  logout(): void {
    if (this.appMode.isServerMode()) {
      this.sessionRestore$ = null;
      this.apiClient?.post('/auth/logout', {}).subscribe({
        complete: () => this.apiClient?.clearCsrfToken(),
        error: () => this.apiClient?.clearCsrfToken(),
      });
      this.clearInMemorySession();
      this.router.navigate(['/login']);
      return;
    }

    this.demoRepo.remove(DEMO_SESSION_KEY);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('currentUser');
    }
    this.clearInMemorySession();
    this.router.navigate(['/login']);
  }

  getCurrentUser(): User | null {
    const active = this.currentUserSubject.value;
    if (!active) return null;

    // In Demo Mode, always validate live active status and live role assignments against usersSignal
    if (this.appMode.isDemoMode()) {
      const live = this.usersSignal().find((u) => u.id === active.id);
      if (live) {
        if (live.aktif === false) {
          this.demoRepo.remove(DEMO_SESSION_KEY);
          this.clearInMemorySession();
          return null;
        }
        return live;
      }
    }
    return active;
  }

  getDemoUsers(): User[] {
    if (this.appMode.isServerMode()) {
      return [];
    }
    return [...this.usersSignal()];
  }

  getRoleDefinitions(): RoleDefinition[] {
    return Object.values(this.rolesSignal());
  }

  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null;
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
    if (!user) return [];
    if (this.appMode.isServerMode() && user.id === this.currentUser()?.id) {
      const serverPerms = this.serverPermissionsSignal();
      if (serverPerms) {
        return [...serverPerms];
      }
    }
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
    if (normalized === '/unauthorized') {
      return true;
    }
    if (normalized === '/dashboard') {
      return roles.some((r) => r !== 'hasta');
    }

    const requiredPerms = ROUTE_REQUIRED_PERMISSIONS[normalized];
    // Deny-by-default for unknown or unmapped routes
    if (!requiredPerms || requiredPerms.length === 0) {
      return false;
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

  // --- Admin User & Role CRUD (Service-level admin:manage protection enforced) ---

  public refreshAdminData(): void {
    if (!this.appMode.isServerMode() || !this.apiClient || !this.hasPermission('admin:manage')) {
      return;
    }
    this.apiClient.get<User[]>('/admin/users').subscribe({
      next: (users) => this.usersSignal.set(users),
    });
    this.apiClient.get<RoleDefinition[]>('/admin/roles').subscribe({
      next: (roles) => {
        const map: Record<string, RoleDefinition> = {};
        for (const r of roles) {
          map[r.id] = r;
        }
        this.rolesSignal.set(map);
      },
    });
    this.apiClient
      .get<Array<{ id: string; timestamp: string; actor: string; action: string; target: string; status: 'Başarılı' | 'Engellendi' }>>(
        '/admin/audit-logs'
      )
      .subscribe({
        next: (logs) =>
          this.auditLogs.set(
            logs.map((l) => ({
              id: l.id,
              timestamp: new Date(l.timestamp),
              actor: l.actor,
              action: l.action,
              target: l.target,
              status: l.status,
            }))
          ),
      });
  }

  public createUserServer(input: {
    name: string;
    email: string;
    password: string;
    department: string;
    role: UserRole;
    roles?: UserRole[];
    aktif?: boolean;
  }): Observable<AdminActionResult> {
    if (!this.apiClient) return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
    const pwErr = validateServerPassword(input.password);
    if (pwErr) {
      return throwError(() => new Error(pwErr));
    }
    return this.apiClient.post<User>('/admin/users', input).pipe(
      tap(() => this.refreshAdminData()),
      map(() => ({ ok: true }))
    );
  }

  public resetUserPasswordServer(id: string, newPassword: string): Observable<AdminActionResult> {
    if (!this.apiClient) return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
    const pwErr = validateServerPassword(newPassword);
    if (pwErr) {
      return throwError(() => new Error(pwErr));
    }
    return this.apiClient
      .post<{ ok: boolean }>(`/admin/users/${encodeURIComponent(id)}/reset-password`, { newPassword })
      .pipe(
        tap(() => this.refreshAdminData()),
        map(() => ({ ok: true }))
      );
  }

  public updateUserServer(
    id: string,
    patch: {
      name?: string;
      email?: string;
      department?: string;
      role?: UserRole;
      roles?: UserRole[];
      aktif?: boolean;
    }
  ): Observable<AdminActionResult> {
    if (!this.apiClient) return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
    return this.apiClient.patch<User>(`/admin/users/${encodeURIComponent(id)}`, patch).pipe(
      tap(() => this.refreshAdminData()),
      map(() => ({ ok: true }))
    );
  }

  public createRoleServer(input: {
    id: string;
    label: string;
    defaultRoute: string;
    permissions: Permission[];
  }): Observable<AdminActionResult> {
    if (!this.apiClient) return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
    return this.apiClient.post<RoleDefinition>('/admin/roles', input).pipe(
      tap(() => this.refreshAdminData()),
      map(() => ({ ok: true }))
    );
  }

  public updateRoleServer(
    roleId: string,
    patch: { label?: string; defaultRoute?: string; permissions?: Permission[] }
  ): Observable<AdminActionResult> {
    if (!this.apiClient) return throwError(() => new Error('HTTP istemcisi yapılandırılmamış.'));
    return this.apiClient.patch<RoleDefinition>(`/admin/roles/${encodeURIComponent(roleId)}`, patch).pipe(
      tap(() => this.refreshAdminData()),
      map(() => ({ ok: true }))
    );
  }

  private ensureAdminManage(actionLabel: string): AdminActionResult | null {
    if (!this.isAuthenticated() || !this.hasPermission('admin:manage')) {
      this.recordAudit(actionLabel, 'Yetkisiz Erişim', 'Engellendi');
      return { ok: false, error: 'Bu işlem için Sistem Yönetimi (admin:manage) yetkisi zorunludur.' };
    }
    return null;
  }

  createUser(input: {
    name: string;
    email: string;
    department: string;
    role: UserRole;
    roles?: UserRole[];
    aktif?: boolean;
  }): AdminActionResult {
    if (this.appMode.isServerMode()) {
      return { ok: false, error: 'Sunucu modunda createUserServer() kullanılmalıdır.' };
    }
    const denied = this.ensureAdminManage('Kullanıcı Ekleme');
    if (denied) return denied;

    const email = input.email.trim().toLowerCase();
    if (!input.name.trim() || !email) {
      return { ok: false, error: 'Ad ve e-posta zorunludur.' };
    }
    if (this.usersSignal().some((u) => (u.email || '').toLowerCase() === email)) {
      return { ok: false, error: 'Bu e-posta adresi zaten kayıtlı.' };
    }

    const extras = (input.roles ?? []).filter((r) => r !== input.role);
    const created: User = {
      id: `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      name: input.name.trim(),
      email,
      department: input.department.trim() || 'Genel',
      role: input.role,
      roles: extras.length > 0 ? extras : undefined,
      aktif: input.aktif ?? true,
    };

    this.usersSignal.update((list) => [created, ...list]);
    this.demoRepo.write(DEMO_USERS_KEY, this.usersSignal());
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
    if (this.appMode.isServerMode()) {
      return { ok: false, error: 'Sunucu modunda updateUserServer() kullanılmalıdır.' };
    }
    const denied = this.ensureAdminManage('Kullanıcı Güncelleme');
    if (denied) return denied;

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
    this.demoRepo.write(DEMO_USERS_KEY, this.usersSignal());

    if (this.currentUser()?.id === id) {
      if (updated.aktif === false) {
        this.logout();
      } else {
        this.setDemoCurrentUser(updated);
      }
    }
    this.recordAudit('Kullanıcı Güncellendi', `${updated.name} (${updated.aktif ? 'Aktif' : 'Pasif'})`, 'Başarılı');
    return { ok: true };
  }

  toggleUserActive(id: string): AdminActionResult {
    const denied = this.ensureAdminManage('Kullanıcı Durum Değişikliği');
    if (denied) return denied;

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
    if (this.appMode.isServerMode()) {
      return { ok: false, error: 'Sunucu modunda createRoleServer() kullanılmalıdır.' };
    }
    const denied = this.ensureAdminManage('Rol Oluşturma');
    if (denied) return denied;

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
    this.demoRepo.write(DEMO_ROLES_KEY, this.rolesSignal());
    this.recordAudit('Rol Oluşturuldu', `${def.label} (${def.permissions.length} izin)`, 'Başarılı');
    return { ok: true };
  }

  updateRole(
    roleId: string,
    patch: { label?: string; defaultRoute?: string; permissions?: Permission[] }
  ): AdminActionResult {
    if (this.appMode.isServerMode()) {
      return { ok: false, error: 'Sunucu modunda updateRoleServer() kullanılmalıdır.' };
    }
    const denied = this.ensureAdminManage('Rol Güncelleme');
    if (denied) return denied;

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
    this.demoRepo.write(DEMO_ROLES_KEY, this.rolesSignal());
    this.recordAudit('Rol Güncellendi', `${updated.label} (${updated.permissions.length} izin)`, 'Başarılı');
    return { ok: true };
  }

  private recordAudit(action: string, target: string, status: 'Başarılı' | 'Engellendi'): void {
    const actor = this.currentUser()?.name || 'Sistem';
    this.auditLogs.update((logs) => [
      {
        id: `log_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
        timestamp: new Date(),
        actor,
        action,
        target,
        status,
      },
      ...logs.slice(0, 49),
    ]);
    this.demoRepo.write(DEMO_AUDIT_KEY, this.auditLogs());
  }

  private clearInMemorySession(): void {
    this.currentUser.set(null);
    this.currentUserSubject.next(null);
    this.serverPermissionsSignal.set(null);
  }

  private setDemoCurrentUser(user: User): void {
    if (!this.appMode.isDemoMode()) return;
    this.demoRepo.write(DEMO_SESSION_KEY, user.id);
    this.currentUser.set(user);
    this.currentUserSubject.next(user);
  }

  private loadDemoSession(): void {
    if (!this.appMode.isDemoMode() || !isPlatformBrowser(this.platformId)) {
      return;
    }
    const savedId = this.demoRepo.read<string | null>(DEMO_SESSION_KEY, () => null);
    if (!savedId) {
      this.clearInMemorySession();
      return;
    }
    const matched = this.usersSignal().find((u) => u.id === savedId);
    if (matched && matched.aktif !== false && isValidUserRole(matched.role)) {
      this.currentUser.set(matched);
      this.currentUserSubject.next(matched);
    } else {
      this.demoRepo.remove(DEMO_SESSION_KEY);
      this.clearInMemorySession();
    }
  }
}
