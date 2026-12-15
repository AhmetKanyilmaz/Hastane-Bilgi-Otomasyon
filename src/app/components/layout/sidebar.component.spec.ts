import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent, SIDEBAR_SECTIONS } from './sidebar.component';
import { routes } from '../../app.routes';
import { User } from '../../models/user.model';

describe('SidebarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    }).compileComponents();
  });

  it('every sidebar route should exist in app.routes.ts layout children', () => {
    const layoutRoute = routes.find((r) => r.path === '' && Array.isArray(r.children));
    const validPaths = new Set((layoutRoute?.children ?? []).map((c) => `/${c.path}`));

    for (const section of SIDEBAR_SECTIONS) {
      for (const item of section.items) {
        expect(validPaths.has(item.route)).withContext(`Missing route: ${item.route}`).toBeTrue();
      }
    }
  });

  it('should filter menu items for doktor role', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const doktor: User = { id: '1', name: 'Dr. Ahmet Yılmaz', role: 'doktor' };
    fixture.componentRef.setInput('currentUser', doktor);
    fixture.detectChanges();

    const visibleRoutes = fixture.componentInstance.visibleSections
      .flatMap((s) => s.items)
      .map((i) => i.route);

    expect(visibleRoutes).toContain('/doktor-ekrani');
    expect(visibleRoutes).toContain('/hastalar');
    expect(visibleRoutes).not.toContain('/mali-isler');
    expect(visibleRoutes).not.toContain('/insan-kaynaklari');
  });

  it('should filter menu items for laborant role and hide non-clinical finance modules', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const laborant: User = { id: '2', name: 'Ayşe Kaya', role: 'laborant' };
    fixture.componentRef.setInput('currentUser', laborant);
    fixture.detectChanges();

    const sections = fixture.componentInstance.visibleSections;
    const visibleRoutes = sections.flatMap((s) => s.items).map((i) => i.route);

    expect(visibleRoutes).toEqual(['/dashboard', '/laboratuvar', '/laborant-ekrani']);
    expect(sections.some((s) => s.title === 'İdari ve Mali Modüller')).toBeFalse();
  });

  it('should show administrative routes for admin role and exclude clinical execution routes', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const admin: User = { id: '4', name: 'Admin User', role: 'admin' };
    fixture.componentRef.setInput('currentUser', admin);
    fixture.detectChanges();

    const visibleRoutes = fixture.componentInstance.visibleSections
      .flatMap((s) => s.items)
      .map((i) => i.route);

    expect(visibleRoutes).toEqual([
      '/dashboard',
      '/mali-isler',
      '/muhasebe-ekrani',
      '/insan-kaynaklari',
      '/stok-yonetimi',
      '/raporlama',
    ]);
    expect(visibleRoutes).not.toContain('/doktor-ekrani');
    expect(visibleRoutes).not.toContain('/laborant-ekrani');
  });

  it('should combine menu items for multi-role user', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const multiRoleUser: User = {
      id: '99',
      name: 'Çoklu Rol',
      role: 'laborant',
      roles: ['eczaci'],
    };
    fixture.componentRef.setInput('currentUser', multiRoleUser);
    fixture.detectChanges();

    const visibleRoutes = fixture.componentInstance.visibleSections
      .flatMap((s) => s.items)
      .map((i) => i.route);

    expect(visibleRoutes).toContain('/laborant-ekrani');
    expect(visibleRoutes).toContain('/stok-yonetimi');
  });
});
