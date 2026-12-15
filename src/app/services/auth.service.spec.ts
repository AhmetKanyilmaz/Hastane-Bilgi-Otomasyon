import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.removeItem('currentUser');
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.removeItem('currentUser');
  });

  it('should start unauthenticated when storage is empty', () => {
    expect(service.isAuthenticated()).toBeFalse();
    expect(service.currentUser()).toBeNull();
  });

  it('should authenticate valid demo user and persist to localStorage', (done) => {
    service.login({ email: 'mehmet.demir@hastane.com', password: '123456' }).subscribe({
      next: (res) => {
        expect(res.user.role).toBe('mali_personel');
        expect(service.isAuthenticated()).toBeTrue();
        expect(service.currentUser()?.email).toBe('mehmet.demir@hastane.com');
        expect(localStorage.getItem('currentUser')).toContain('mehmet.demir@hastane.com');
        done();
      },
      error: done.fail,
    });
  });

  it('should reject invalid credentials', (done) => {
    service.login({ email: 'admin@hastane.com', password: 'wrong' }).subscribe({
      next: () => done.fail('Expected error for invalid password'),
      error: (err) => {
        expect(err).toBeTruthy();
        expect(service.isAuthenticated()).toBeFalse();
        done();
      },
    });
  });

  it('should return correct default routes for each role', () => {
    expect(service.getDefaultRouteForRole('admin')).toBe('/dashboard');
    expect(service.getDefaultRouteForRole('doktor')).toBe('/doktor-ekrani');
    expect(service.getDefaultRouteForRole('laborant')).toBe('/laborant-ekrani');
    expect(service.getDefaultRouteForRole('mali_personel')).toBe('/mali-isler');
    expect(service.getDefaultRouteForRole('hasta')).toBe('/doktor-randevu');
  });

  it('should support all 12 roles and action-level permissions', () => {
    expect(service.getDemoUsers().length).toBe(12);

    service.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    expect(service.hasPermission('muayene:write')).toBeTrue();
    expect(service.hasPermission('fatura:manage')).toBeFalse();
    expect(service.hasPermission('admin:manage')).toBeFalse();

    service.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    expect(service.hasPermission('admin:manage')).toBeTrue();
    expect(service.hasPermission('fatura:manage')).toBeTrue();
  });

  it('should evaluate multi-role users across combined roles and permissions', () => {
    const multiUser = {
      id: '99',
      name: 'Dr. Çoklu Rol',
      role: 'doktor' as const,
      roles: ['mali_personel' as const],
    };
    expect(service.getUserRoles(multiUser)).toEqual(['doktor', 'mali_personel']);
    expect(service.getUserPermissions(multiUser)).toContain('muayene:write');
    expect(service.getUserPermissions(multiUser)).toContain('fatura:manage');
  });

  it('should clear user and navigate to /login on logout', () => {
    const navSpy = spyOn(router, 'navigate');
    service.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();

    service.logout();

    expect(service.isAuthenticated()).toBeFalse();
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
