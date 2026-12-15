import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { authGuard, guestGuard, permissionGuard, roleGuard } from './auth.guards';

describe('Auth & RBAC Guards', () => {
  let authService: AuthService;

  beforeEach(() => {
    localStorage.removeItem('currentUser');
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.removeItem('currentUser');
  });

  it('authGuard should redirect unauthenticated users to /login with returnUrl', () => {
    const route = {} as ActivatedRouteSnapshot;
    const state = { url: '/mali-isler' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result instanceof UrlTree).toBeTrue();
    expect((result as UrlTree).toString()).toBe('/login?returnUrl=%2Fmali-isler');
  });

  it('authGuard should allow authenticated users', () => {
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    const route = {} as ActivatedRouteSnapshot;
    const state = { url: '/dashboard' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(result).toBeTrue();
  });

  it('guestGuard should redirect authenticated users to their role default route', () => {
    authService.login({ email: 'ayse.kaya@hastane.com', password: '123456' }).subscribe();
    const route = {} as ActivatedRouteSnapshot;
    const state = { url: '/login' } as RouterStateSnapshot;

    const result = TestBed.runInInjectionContext(() => guestGuard(route, state));

    expect(result instanceof UrlTree).toBeTrue();
    expect((result as UrlTree).toString()).toBe('/laborant-ekrani');
  });

  it('roleGuard should allow user with matching role and block unauthorized role', () => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    const state = { url: '/mali-isler' } as RouterStateSnapshot;

    const doktorRoute = { data: { roles: ['admin', 'doktor'] } } as unknown as ActivatedRouteSnapshot;
    const allowedResult = TestBed.runInInjectionContext(() => roleGuard(doktorRoute, state));
    expect(allowedResult).toBeTrue();

    const maliRoute = { data: { roles: ['admin', 'mali_personel'] } } as unknown as ActivatedRouteSnapshot;
    const blockedResult = TestBed.runInInjectionContext(() => roleGuard(maliRoute, state));
    expect(blockedResult instanceof UrlTree).toBeTrue();
    expect((blockedResult as UrlTree).toString()).toBe('/unauthorized');
  });

  it('permissionGuard should allow matching permission and block missing permission', () => {
    authService.login({ email: 'zeynep.arslan@hastane.com', password: '123456' }).subscribe();
    const state = { url: '/hastalar' } as RouterStateSnapshot;

    const allowedRoute = { data: { permissions: ['hasta:read'] } } as unknown as ActivatedRouteSnapshot;
    expect(TestBed.runInInjectionContext(() => permissionGuard(allowedRoute, state))).toBeTrue();

    const blockedRoute = { data: { permissions: ['fatura:manage'] } } as unknown as ActivatedRouteSnapshot;
    const blocked = TestBed.runInInjectionContext(() => permissionGuard(blockedRoute, state));
    expect(blocked instanceof UrlTree).toBeTrue();
    expect((blocked as UrlTree).toString()).toBe('/unauthorized');
  });
});
