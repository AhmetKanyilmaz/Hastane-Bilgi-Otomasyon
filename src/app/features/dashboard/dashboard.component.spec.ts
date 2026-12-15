import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeTr from '@angular/common/locales/tr';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../services/auth.service';

registerLocaleData(localeTr);

describe('DashboardComponent', () => {
  let authService: AuthService;

  beforeEach(async () => {
    localStorage.removeItem('currentUser');
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'tr-TR' },
      ],
    }).compileComponents();
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.removeItem('currentUser');
  });

  it('should hide financial KPIs and Mali İşler quick link for doktor role', () => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.isAdmin).toBeFalse();
    expect(comp.canViewFinancials).toBeFalse();
    expect(comp.visibleQuickLinks.some((l) => l.route === '/mali-isler')).toBeFalse();
  });

  it('should show admin matrix, 9 users, and financial KPIs for admin role', () => {
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.isAdmin).toBeTrue();
    expect(comp.canViewFinancials).toBeTrue();
    expect(comp.allUsers.length).toBe(9);
    expect(comp.roleMatrix.length).toBe(9);
    expect(comp.visibleQuickLinks.length).toBe(10);

    comp.selectedRoleFilter = 'hemsire';
    comp.filterUsers();
    expect(comp.filteredUsers.length).toBe(1);
    expect(comp.filteredUsers[0].name).toBe('Zeynep Arslan');
  });
});
