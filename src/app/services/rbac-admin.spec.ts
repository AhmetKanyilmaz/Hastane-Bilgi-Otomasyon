import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { roleGuard } from '../core/auth/auth.guards';
import { BuiltInRole } from '../models/user.model';

describe('PHASE 06.2 — 12 Roles, Admin CRUD, Multi-Role & Dynamic Permissions', () => {
  let authService: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should enforce positive and negative route access for all 12 roles including least-privilege admin', () => {
    const cases: { email: string; role: BuiltInRole; allowed: string; denied: string }[] = [
      { email: 'admin@hastane.com', role: 'admin', allowed: 'insan-kaynaklari', denied: 'doktor-ekrani' },
      { email: 'selim.karahan@hastane.com', role: 'hastane_yoneticisi', allowed: 'raporlama', denied: 'laborant-ekrani' },
      { email: 'dr.ahmet@hastane.com', role: 'doktor', allowed: 'doktor-ekrani', denied: 'mali-isler' },
      { email: 'zeynep.arslan@hastane.com', role: 'hemsire', allowed: 'hastalar', denied: 'mali-isler' },
      { email: 'ayse.kaya@hastane.com', role: 'laborant', allowed: 'laborant-ekrani', denied: 'doktor-ekrani' },
      { email: 'caner.yildiz@hastane.com', role: 'radyoloji_teknisyeni', allowed: 'radyoloji', denied: 'insan-kaynaklari' },
      { email: 'mehmet.demir@hastane.com', role: 'mali_personel', allowed: 'mali-isler', denied: 'doktor-ekrani' },
      { email: 'gamze.celik@hastane.com', role: 'ik_personeli', allowed: 'insan-kaynaklari', denied: 'mali-isler' },
      { email: 'burak.koc@hastane.com', role: 'depo_sorumlusu', allowed: 'stok-yonetimi', denied: 'insan-kaynaklari' },
      { email: 'elif.sahin@hastane.com', role: 'sekreter', allowed: 'randevular', denied: 'stok-yonetimi' },
      { email: 'murat.aydin@hastane.com', role: 'eczaci', allowed: 'stok-yonetimi', denied: 'mali-isler' },
      { email: 'deniz.ozturk@hastane.com', role: 'hasta', allowed: 'doktor-randevu', denied: 'dashboard' },
    ];

    for (const c of cases) {
      authService.login({ email: c.email, password: '123456' }).subscribe((res) => {
        expect(res.user.role).toBe(c.role);
      });

      const allowedSnap = { routeConfig: { path: c.allowed } } as unknown as ActivatedRouteSnapshot;
      const deniedSnap = { routeConfig: { path: c.denied } } as unknown as ActivatedRouteSnapshot;
      const state = { url: `/${c.allowed}` } as RouterStateSnapshot;

      expect(TestBed.runInInjectionContext(() => roleGuard(allowedSnap, state)))
        .withContext(`${c.role} should access /${c.allowed}`)
        .toBeTrue();

      const deniedResult = TestBed.runInInjectionContext(() => roleGuard(deniedSnap, state));
      expect(deniedResult instanceof UrlTree)
        .withContext(`${c.role} should be blocked from /${c.denied}`)
        .toBeTrue();
      expect((deniedResult as UrlTree).toString()).toBe('/unauthorized');
    }

    // Admin gereksiz klinik izinlere sahip olmamalı
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    expect(authService.hasPermission('muayene:write')).toBeFalse();
    expect(authService.hasPermission('lab:approve')).toBeFalse();
    expect(authService.hasPermission('admin:manage')).toBeTrue();
  });

  it('should support user CRUD, department assignment, inactive login block, and last-active-admin protection', () => {
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();

    // Son aktif admin pasifleştirilemez
    const blockedDeactivate = authService.toggleUserActive('4');
    expect(blockedDeactivate.ok).toBeFalse();
    expect(blockedDeactivate.error).toContain('Son aktif sistem yöneticisi');

    // Yeni kullanıcı ekle (pasif) ve girişi engelle
    const created = authService.createUser({
      name: 'Test İK Uzmanı',
      email: 'test.ik@hastane.com',
      department: 'İnsan Kaynakları',
      role: 'ik_personeli',
      roles: ['depo_sorumlusu'],
      aktif: false,
    });
    expect(created.ok).toBeTrue();

    authService.login({ email: 'test.ik@hastane.com', password: '123456' }).subscribe({
      next: () => fail('Inactive account should not log in'),
      error: (err) => expect(err.message).toContain('pasif'),
    });

    // Aktifleştir ve çoklu rol yetkilerini doğrula
    const addedUser = authService.usersSignal().find((u) => u.email === 'test.ik@hastane.com')!;
    expect(authService.toggleUserActive(addedUser.id).ok).toBeTrue();

    authService.login({ email: 'test.ik@hastane.com', password: '123456' }).subscribe();
    expect(authService.hasPermission('ik:manage')).toBeTrue();
    expect(authService.hasPermission('stok:manage')).toBeTrue();
    expect(authService.canAccessRoute('/insan-kaynaklari')).toBeTrue();
    expect(authService.canAccessRoute('/stok-yonetimi')).toBeTrue();
  });

  it('should create custom role and dynamically reflect permission updates in route & menu access', () => {
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();

    const roleCreated = authService.createRole({
      id: 'denetci',
      label: 'İç Denetçi',
      defaultRoute: '/raporlama',
      permissions: ['rapor:view'],
    });
    expect(roleCreated.ok).toBeTrue();

    authService.createUser({
      name: 'Denetçi Ali',
      email: 'denetci@hastane.com',
      department: 'İç Denetim',
      role: 'denetci',
      aktif: true,
    });

    authService.login({ email: 'denetci@hastane.com', password: '123456' }).subscribe();
    expect(authService.canAccessRoute('/raporlama')).toBeTrue();
    expect(authService.canAccessRoute('/mali-isler')).toBeFalse();
    expect(authService.canAccessRoute('/bilinmeyen-rota')).toBeFalse();

    // Yetkisiz kullanıcı (denetci) rol güncelleyememeli
    expect(authService.updateRole('denetci', { permissions: ['rapor:view', 'fatura:manage'] }).ok).toBeFalse();

    // Admin rol iznini güncellediğinde rota erişimi anında yansımalı
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    expect(authService.updateRole('denetci', { permissions: ['rapor:view', 'fatura:manage'] }).ok).toBeTrue();

    authService.login({ email: 'denetci@hastane.com', password: '123456' }).subscribe();
    expect(authService.canAccessRoute('/mali-isler')).toBeTrue();
  });
});
