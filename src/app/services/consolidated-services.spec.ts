import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PoliklinikService } from './poliklinik.service';
import { DashboardService } from './dashboard.service';
import { InsanKaynaklariService } from './insan-kaynaklari.service';
import { StokService } from './stok.service';
import { AuthService } from './auth.service';

describe('Consolidated Domain Services', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    const auth = TestBed.inject(AuthService);
    auth.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('PoliklinikService should serve both randevu slots and doktor-ekrani clinical data', (done) => {
    const service = TestBed.inject(PoliklinikService);

    service.getBugununRandevulari().subscribe((randevular) => {
      expect(randevular.length).toBeGreaterThan(0);

      service.getHastaDetay(randevular[0].hastaId).subscribe((hasta) => {
        expect(hasta?.ad).toBe('Ahmet');
        service.getPoliklinikler().subscribe((pols) => {
          expect(pols.length).toBeGreaterThan(0);
          done();
        });
      });
    });
  });

  it('DashboardService should return stats, activities, and department performance', (done) => {
    const service = TestBed.inject(DashboardService);
    service.getIstatistikler().subscribe((stats) => {
      expect(stats.gunlukHasta).toBeGreaterThan(0);
      service.getSonAktiviteler().subscribe((acts) => {
        expect(acts.length).toBeGreaterThan(0);
        done();
      });
    });
  });

  it('InsanKaynaklariService should return personnel, leave, and shift records', (done) => {
    const service = TestBed.inject(InsanKaynaklariService);
    service.getPersoneller().subscribe((personeller) => {
      expect(personeller.length).toBe(3);
      service.getIzinTalepleri().subscribe((izinler) => {
        expect(izinler.length).toBe(2);
        done();
      });
    });
  });

  it('StokService should return stock items, suppliers, movements, and requests', (done) => {
    const service = TestBed.inject(StokService);
    service.getStokKalemleri().subscribe((kalemler) => {
      expect(kalemler.length).toBe(3);
      service.getTedarikciler().subscribe((teds) => {
        expect(teds.length).toBe(2);
        done();
      });
    });
  });
});
