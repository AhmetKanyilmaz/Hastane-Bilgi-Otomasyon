import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { RaporlamaService } from './raporlama.service';

describe('PHASE 06.3 — RaporlamaService (Dynamic Calculation, Filtering & RBAC)', () => {
  let authService: AuthService;
  let raporlamaService: RaporlamaService;

  beforeEach(() => {
    localStorage.removeItem('currentUser');
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
    raporlamaService = TestBed.inject(RaporlamaService);
  });

  afterEach(() => {
    localStorage.removeItem('currentUser');
  });

  it('should scope doktor to clinical reports only and block financial/HR/stock data & CSV export', (done) => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();

    raporlamaService.getSnapshot().subscribe((snap) => {
      expect(snap.authorizedDomains).toEqual(['klinik']);
      expect(snap.hastaRandevu).not.toBeNull();
      expect(snap.poliklinik).not.toBeNull();
      expect(snap.labRadyoloji).not.toBeNull();
      expect(snap.mali).toBeNull();
      expect(snap.ik).toBeNull();
      expect(snap.stok).toBeNull();

      expect(snap.hastaRandevu!.toplamHasta).toBeGreaterThan(0);
      expect(snap.hastaRandevu!.toplamRandevu).toBeGreaterThan(0);

      const okCsv = raporlamaService.exportCsv('hastaRandevu', snap);
      expect(okCsv.ok).toBeTrue();
      expect(okCsv.csv).toContain('Randevu ID;Hasta;Poliklinik');

      const deniedMaliCsv = raporlamaService.exportCsv('mali', snap);
      expect(deniedMaliCsv.ok).toBeFalse();

      const deniedIkCsv = raporlamaService.exportCsv('ik', snap);
      expect(deniedIkCsv.ok).toBeFalse();
      done();
    });
  });

  it('should scope mali_personel to financial & stock reports and block clinical & HR reports', (done) => {
    authService.login({ email: 'mehmet.demir@hastane.com', password: '123456' }).subscribe();

    raporlamaService.getSnapshot().subscribe((snap) => {
      expect(snap.authorizedDomains).toEqual(['mali', 'stok']);
      expect(snap.mali).not.toBeNull();
      expect(snap.stok).not.toBeNull();
      expect(snap.hastaRandevu).toBeNull();
      expect(snap.ik).toBeNull();

      expect(snap.mali!.toplamFaturaTutari).toBeGreaterThan(0);

      const okMali = raporlamaService.exportCsv('mali', snap);
      expect(okMali.ok).toBeTrue();
      expect(okMali.csv).toContain('Fatura No;Hasta;Tarih');

      const deniedKlinik = raporlamaService.exportCsv('hastaRandevu', snap);
      expect(deniedKlinik.ok).toBeFalse();
      done();
    });
  });

  it('should deny unauthorized roles without rapor:view and block CSV export when rapor:export is revoked', (done) => {
    authService.login({ email: 'elif.sahin@hastane.com', password: '123456' }).subscribe();

    raporlamaService.getSnapshot().subscribe((sekSnap) => {
      expect(sekSnap.authorizedDomains).toEqual([]);
      expect(sekSnap.hastaRandevu).toBeNull();
      expect(raporlamaService.exportCsv('hastaRandevu', sekSnap).ok).toBeFalse();

      // Şimdi admin ile giriş yapıp rapor:export iznini kaldır
      authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
      const adminRole = authService.rolesSignal()['admin'];
      authService.updateRole('admin', {
        permissions: adminRole.permissions.filter((p) => p !== 'rapor:export'),
      });

      raporlamaService.getSnapshot().subscribe((adminSnap) => {
        expect(adminSnap.mali).not.toBeNull();
        expect(adminSnap.hastaRandevu).toBeNull();
        const blockedExport = raporlamaService.exportCsv('mali', adminSnap);
        expect(blockedExport.ok).toBeFalse();
        done();
      });
    });
  });

  it('should filter clinical metrics dynamically by department and date range', (done) => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();

    raporlamaService.getSnapshot({ departman: 'Dahiliye' }).subscribe((dahiliyeSnap) => {
      expect(dahiliyeSnap.hastaRandevu).not.toBeNull();
      expect(dahiliyeSnap.hastaRandevu!.randevular.every((r) => r.poliklinikAdi === 'Dahiliye')).toBeTrue();
      expect(dahiliyeSnap.poliklinik!.rows.length).toBeLessThanOrEqual(1);

      raporlamaService
        .getSnapshot({
          startDate: new Date('2030-01-01'),
          endDate: new Date('2030-01-31'),
        })
        .subscribe((futureSnap) => {
          expect(futureSnap.hastaRandevu!.toplamRandevu).toBe(0);
          done();
        });
    });
  });
});
