import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeTr from '@angular/common/locales/tr';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DoktorEkraniComponent } from './doktor-ekrani.component';
import { AuthService } from '../../services/auth.service';

registerLocaleData(localeTr);

describe('DoktorEkraniComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DoktorEkraniComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'tr-TR' },
      ],
    }).compileComponents();
    const auth = TestBed.inject(AuthService);
    auth.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should load today appointments and mask TC/phone by default', () => {
    const fixture = TestBed.createComponent(DoktorEkraniComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.randevular.length).toBe(3);
    expect(comp.filteredRandevular.length).toBe(3);
    expect(comp.displayTc('12345678901')).toBe('123*****901');
    expect(comp.displayPhone('0532 123 45 67')).toBe('0532 *** ** 67');

    comp.maskPii = false;
    expect(comp.displayTc('12345678901')).toBe('12345678901');
  });

  it('should filter appointments by search query and status', () => {
    const fixture = TestBed.createComponent(DoktorEkraniComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.searchQuery = 'Fatma';
    comp.filterRandevular();
    expect(comp.filteredRandevular.length).toBe(1);
    expect(comp.filteredRandevular[0].hasta.ad).toBe('Fatma');

    comp.searchQuery = '';
    comp.selectedDurum = 'Tamamlandı';
    comp.filterRandevular();
    expect(comp.filteredRandevular.length).toBe(1);
    expect(comp.filteredRandevular[0].hasta.ad).toBe('Mehmet');
  });

  it('should load patient details and transition Bekliyor to Başladı on selection', () => {
    const fixture = TestBed.createComponent(DoktorEkraniComponent);
    const comp = fixture.componentInstance;
    comp.ngOnInit();

    const first = comp.randevular[0];
    comp.selectRandevu(first);
    fixture.detectChanges();

    expect(comp.selectedHasta?.ad).toBe('Ahmet');
    expect(first.durum).toBe('Başladı');
    expect(comp.muayeneGecmisi.length).toBeGreaterThan(0);
    expect(comp.labSonuclari.length).toBeGreaterThan(0);
  });

  it('should toggle tests and clear selected tests on sendIstem', () => {
    const fixture = TestBed.createComponent(DoktorEkraniComponent);
    const comp = fixture.componentInstance;
    comp.ngOnInit();

    comp.selectRandevu(comp.randevular[0]);
    comp.toggleTest('Tam Kan Sayımı', true);
    expect(comp.selectedTests).toEqual(['Tam Kan Sayımı']);

    comp.sendIstem();
    expect(comp.selectedTests.length).toBe(0);
  });
});
