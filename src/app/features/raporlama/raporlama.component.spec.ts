import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeTr from '@angular/common/locales/tr';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RaporlamaComponent } from './raporlama.component';

registerLocaleData(localeTr);

function waitForSnapshot(fixture: ComponentFixture<RaporlamaComponent>, cb: () => void): void {
  const check = () => {
    if (fixture.componentInstance.snapshot()) {
      fixture.detectChanges();
      cb();
    } else {
      setTimeout(check, 50);
    }
  };
  setTimeout(check, 50);
}

describe('RaporlamaComponent (PHASE 06.3 UI & Role Tabs)', () => {
  let authService: AuthService;

  beforeEach(async () => {
    localStorage.removeItem('currentUser');
    await TestBed.configureTestingModule({
      imports: [RaporlamaComponent],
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

  it('should render only clinical report tabs for doktor and hide financial/HR/stock tabs', (done) => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();

    const fixture = TestBed.createComponent(RaporlamaComponent);
    fixture.detectChanges();

    waitForSnapshot(fixture, () => {
      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('Hasta & Randevu');
      expect(text).toContain('Poliklinik Performansı');
      expect(text).toContain('Lab & Radyoloji');
      expect(text).not.toContain('Gelir & Fatura');
      expect(text).not.toContain('Personel & Vardiya');
      done();
    });
  });

  it('should render financial & stock tabs for mali_personel and hide clinical tabs', (done) => {
    authService.login({ email: 'mehmet.demir@hastane.com', password: '123456' }).subscribe();

    const fixture = TestBed.createComponent(RaporlamaComponent);
    fixture.detectChanges();

    waitForSnapshot(fixture, () => {
      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('Gelir & Fatura');
      expect(text).toContain('Stok & Kritik Stok');
      expect(text).not.toContain('Hasta & Randevu');
      expect(text).not.toContain('Personel & Vardiya');
      done();
    });
  });
});
