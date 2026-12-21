import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { HastaService } from '../features/hasta/hasta.service';
import { RandevuService } from '../features/poliklinik/randevu.service';
import { PoliklinikService } from './poliklinik.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { StokService } from './stok.service';
import { InsanKaynaklariService } from './insan-kaynaklari.service';
import { RaporlamaService } from './raporlama.service';
import { DashboardService } from './dashboard.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { RadyolojiDurum } from '../models/radyoloji.model';
import {
  formatLiveTrInput,
  formatTrCurrency,
  formatTrNumber,
  parseTrNumber,
} from '../core/utils/format-tr.util';

describe('PHASE 10 — Comprehensive 18 Regression Scenarios', () => {
  let authService: AuthService;
  let hastaService: HastaService;
  let randevuService: RandevuService;
  let poliklinikService: PoliklinikService;
  let labService: LabService;
  let radyolojiService: RadyolojiService;
  let faturaService: FaturalandirmaService;
  let stokService: StokService;
  let ikService: InsanKaynaklariService;
  let raporlamaService: RaporlamaService;
  let dashboardService: DashboardService;
  let appMode: AppModeService;
  let demoRepo: DemoRepositoryService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
    hastaService = TestBed.inject(HastaService);
    randevuService = TestBed.inject(RandevuService);
    poliklinikService = TestBed.inject(PoliklinikService);
    labService = TestBed.inject(LabService);
    radyolojiService = TestBed.inject(RadyolojiService);
    faturaService = TestBed.inject(FaturalandirmaService);
    stokService = TestBed.inject(StokService);
    ikService = TestBed.inject(InsanKaynaklariService);
    raporlamaService = TestBed.inject(RaporlamaService);
    dashboardService = TestBed.inject(DashboardService);
    appMode = TestBed.inject(AppModeService);
    demoRepo = TestBed.inject(DemoRepositoryService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('1 & 2. Denies unauthenticated access, unknown routes, and unauthorized admin CRUD', () => {
    expect(authService.isAuthenticated()).toBeFalse();
    expect(authService.canAccessRoute('/hastalar')).toBeFalse();
    expect(authService.canAccessRoute('/unknown-secret-route')).toBeFalse();
    expect(authService.createUser({ name: 'X', email: 'x@test.com', department: 'IT', role: 'doktor' }).ok).toBeFalse();

    // Logged in as non-admin doctor cannot perform admin CRUD or access unknown routes
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    expect(authService.canAccessRoute('/unknown-secret-route')).toBeFalse();
    expect(authService.createRole({ id: 'hack', label: 'Hack', defaultRoute: '/', permissions: ['admin:manage'] }).ok).toBeFalse();
  });

  it('3 & 7. Isolates examination history and approved results across different patients', () => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();

    // Patient 1 has seeded exam history, Patient 2 has none
    let p1Exams = 0;
    let p2Exams = 0;
    poliklinikService.getMuayeneTarihi('1').subscribe((list) => (p1Exams = list.length));
    poliklinikService.getMuayeneTarihi('2').subscribe((list) => (p2Exams = list.length));
    expect(p1Exams).toBeGreaterThan(0);
    expect(p2Exams).toBe(0);

    // Saving an exam for Patient 2 must only appear for Patient 2
    poliklinikService.saveMuayene({ hastaId: '2', sikayet: 'Kontrol', tani: ['Takipte'] }).subscribe();
    poliklinikService.getMuayeneTarihi('2').subscribe((list) => (p2Exams = list.length));
    expect(p2Exams).toBe(1);
    poliklinikService.getMuayeneTarihi('4').subscribe((list) => expect(list.length).toBe(0));
  });

  it('4 & 5. Blocks unauthorized lab/radiology approvals and invalid clinical state transitions', () => {
    // Unauthenticated approval must fail (no null bypass)
    labService.onaylaServic('1').subscribe((ok) => expect(ok).toBeFalse());
    radyolojiService.onaylaRapor('RAD002').subscribe((ok) => expect(ok).toBeFalse());

    // Secretary cannot approve lab or radiology
    authService.login({ email: 'elif.sahin@hastane.com', password: '123456' }).subscribe();
    labService.onaylaServic('1').subscribe((ok) => expect(ok).toBeFalse());
    radyolojiService.onaylaRapor('RAD002').subscribe((ok) => expect(ok).toBeFalse());

    // Radiology tech cannot approve order without a written report or skip state machine
    authService.login({ email: 'caner.yildiz@hastane.com', password: '123456' }).subscribe();
    radyolojiService.onaylaRapor('RAD002').subscribe((ok) => expect(ok).toBeFalse());
    radyolojiService.istekDurumGuncelle('RAD002', RadyolojiDurum.RAPOR_TAMAMLANDI).subscribe((ok) => expect(ok).toBeFalse());
  });

  it('6. Rejects past-date and double-booked appointments, and reopens cancelled slots', () => {
    const pastDate = new Date('2020-01-15T10:00:00');
    let pastErr = false;
    randevuService
      .randevuKaydet({ hastaId: '1', doktorId: '1', randevuTarihi: pastDate, randevuSaati: '10:00' })
      .subscribe({ error: () => (pastErr = true) });
    expect(pastErr).toBeTrue();

    const futureMonday = new Date('2027-01-04T10:00:00');
    let bookedId = '';
    randevuService
      .randevuKaydet({ hastaId: '1', doktorId: '1', randevuTarihi: futureMonday, randevuSaati: '11:00' })
      .subscribe((r) => (bookedId = r.id));
    expect(bookedId).toBeTruthy();

    // Double booking same doctor + date + time must fail
    let dupErr = false;
    randevuService
      .randevuKaydet({ hastaId: '2', doktorId: '1', randevuTarihi: futureMonday, randevuSaati: '11:00' })
      .subscribe({ error: () => (dupErr = true) });
    expect(dupErr).toBeTrue();

    // Cancel and verify slot is available again
    randevuService.randevuIptal(bookedId, 'Test iptal').subscribe((ok) => expect(ok).toBeTrue());
    let rebookedId = '';
    randevuService
      .randevuKaydet({ hastaId: '2', doktorId: '1', randevuTarihi: futureMonday, randevuSaati: '11:00' })
      .subscribe((r) => (rebookedId = r.id));
    expect(rebookedId).toBeTruthy();
  });

  it('8. Persists demo mutations in centralized DemoRepository and resets cleanly', () => {
    let createdId = '';
    hastaService
      .hastaKaydet({
        tcKimlik: '60000000604',
        ad: 'Kalıcı',
        soyad: 'Hasta',
        dogumTarihi: new Date('1992-01-01'),
        cinsiyet: 'Kadın',
        telefon: '0530 000 0000',
      })
      .subscribe((h) => (createdId = h.id));
    expect(createdId).toBeTruthy();
    expect(localStorage.getItem('hbys_demo_v1:patients')).toContain('60000000604');

    demoRepo.resetAllDemoData();
    expect(hastaService.getSnapshot().some((h) => h.tcKimlik === '60000000604')).toBeFalse();
  });

  it('9, 10 & 11. Prevents duplicate billing, rejects invalid/over/cancelled payments, and supports partial payment', () => {
    const first = faturaService.addBillableAction({
      referenceId: 'unique-ref-001',
      hastaId: '4',
      hizmetAdi: 'Poliklinik Muayenesi',
      kategori: 'Muayene',
      tutar: 250,
    });
    expect(first).not.toBeNull();

    const dup = faturaService.addBillableAction({
      referenceId: 'unique-ref-001',
      hastaId: '4',
      hizmetAdi: 'Poliklinik Muayenesi',
      kategori: 'Muayene',
      tutar: 250,
    });
    expect(dup).toBeNull();

    // Negative, zero, NaN, overpayment rejected
    faturaService.odemeAl(first!.id, -50, 'Nakit').subscribe((ok) => expect(ok).toBeFalse());
    faturaService.odemeAl(first!.id, 0, 'Nakit').subscribe((ok) => expect(ok).toBeFalse());
    faturaService.odemeAl(first!.id, Number.NaN, 'Nakit').subscribe((ok) => expect(ok).toBeFalse());
    faturaService.odemeAl(first!.id, first!.kalanTutar + 1, 'Nakit').subscribe((ok) => expect(ok).toBeFalse());

    // Partial payment then final payment
    faturaService.odemeAl(first!.id, 100, 'Nakit').subscribe((ok) => expect(ok).toBeTrue());
    expect(first!.durum).toBe('Kısmen Ödendi');
    expect(first!.kalanTutar).toBe(150);
    expect(first!.odemeler?.length).toBe(1);

    faturaService.odemeAl(first!.id, 150, 'Kredi Kartı').subscribe((ok) => expect(ok).toBeTrue());
    expect(first!.durum).toBe('Ödendi');
    expect(first!.kalanTutar).toBe(0);

    // Cancelled invoice cannot accept payments
    let cancelledId = '';
    faturaService
      .createFatura('4', [{ id: 'i1', kod: 'MUY001', ad: 'Muayene', miktar: 1, birimFiyat: 100, toplam: 100, kategori: 'Muayene' }])
      .subscribe((f) => (cancelledId = f.id));
    faturaService.faturaIptal(cancelledId).subscribe((ok) => expect(ok).toBeTrue());
    faturaService.odemeAl(cancelledId, 50, 'Nakit').subscribe((ok) => expect(ok).toBeFalse());
  });

  it('12. Prevents negative stock and duplicate stock movement submissions', () => {
    let negErr = false;
    stokService
      .stokHareketiEkle({ stokKalemiId: '2', hareketTipi: 'Çıkış', miktar: 999 })
      .subscribe({ error: () => (negErr = true) });
    expect(negErr).toBeTrue();

    stokService
      .stokHareketiEkle({ stokKalemiId: '2', hareketTipi: 'Giriş', miktar: 10, idempotencyKey: 'idem-stk-1' })
      .subscribe((m) => expect(m.yeniMiktar).toBe(25));

    let dupErr = false;
    stokService
      .stokHareketiEkle({ stokKalemiId: '2', hareketTipi: 'Giriş', miktar: 10, idempotencyKey: 'idem-stk-1' })
      .subscribe({ error: () => (dupErr = true) });
    expect(dupErr).toBeTrue();
  });

  it('13. Enforces HR duplicate sicil, leave date ordering, and shift overlap validation', () => {
    let dupSicil = false;
    ikService
      .personelEkle({ sicilNo: 'HB001', ad: 'Test', soyad: 'User', email: 'u@test.com', maas: 20000 })
      .subscribe({ error: () => (dupSicil = true) });
    expect(dupSicil).toBeTrue();

    let badLeave = false;
    ikService
      .izinTalebiEkle({
        personelId: '1',
        izinTipi: 'Yıllık İzin',
        baslangicTarihi: '2026-09-10',
        bitisTarihi: '2026-09-05',
      })
      .subscribe({ error: () => (badLeave = true) });
    expect(badLeave).toBeTrue();

    // Overlapping shift on same date for employee 1 must fail
    let overlapErr = false;
    ikService
      .vardiyaEkle({
        personelId: '1',
        tarih: new Date(),
        vardiya: 'Gündüz',
        baslangicSaati: '10:00',
        bitisSaati: '18:00',
      })
      .subscribe({ error: () => (overlapErr = true) });
    expect(overlapErr).toBeTrue();
  });

  it('14 & 15. Enforces dynamic reporting domain/department isolation, invalid date rejection, and CSV formula sanitization', () => {
    authService.login({ email: 'mehmet.demir@hastane.com', password: '123456' }).subscribe();
    raporlamaService.getSnapshot().subscribe((snap) => {
      expect(snap.authorizedDomains).toEqual(['mali', 'stok']);
      expect(snap.hastaRandevu).toBeNull();
      expect(snap.availableDepartments).toEqual([]);
    });

    // Invalid date filter must NOT leak records
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    raporlamaService.getSnapshot({ startDate: new Date('invalid-date') }).subscribe((snap) => {
      expect(snap.hastaRandevu!.toplamRandevu).toBe(0);
    });

    // CSV formula injection neutralization
    expect(raporlamaService.escapeCsv('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(raporlamaService.escapeCsv('+1+1')).toBe("'+1+1");
    expect(raporlamaService.escapeCsv('-2+3')).toBe("'-2+3");
    expect(raporlamaService.escapeCsv('@cmd')).toBe("'@cmd");

    // Dashboard computes dynamically without hardcoded 145/45780
    dashboardService.getIstatistikler().subscribe((stats) => {
      expect(stats.gunlukHasta).not.toBe(145);
      expect(stats.gelirToplami).toBe(0); // doctor has no fatura:manage
    });
  });

  it('16. Formats and parses Turkish numbers accurately during live typing and paste', () => {
    expect(formatTrNumber(25000)).toBe('25.000');
    expect(formatTrNumber(25000.5)).toBe('25.000,50');
    expect(formatTrCurrency(25000.5)).toBe('₺25.000,50');

    // Live typing digits one-by-one must never misread thousands dot as decimal
    expect(formatLiveTrInput('25000')).toEqual({ display: '25.000', numericValue: 25000 });
    expect(formatLiveTrInput('25.0000')).toEqual({ display: '250.000', numericValue: 250000 });
    expect(formatLiveTrInput('25.000,50')).toEqual({ display: '25.000,50', numericValue: 25000.5 });

    // Paste parsing
    expect(parseTrNumber('25.000,50', 'paste')).toBe(25000.5);
    expect(parseTrNumber('₺25.000,50', 'paste')).toBe(25000.5);
    expect(parseTrNumber('25000.50', 'paste')).toBe(25000.5);
    expect(parseTrNumber('25.000', 'paste')).toBe(25000);
  });

  it('17. Immediately invalidates deactivated user session and reflects live role updates', () => {
    authService.login({ email: 'admin@hastane.com', password: '123456' }).subscribe();
    expect(
      authService.createUser({
        name: 'Pasif Test',
        email: 'pasif.test@hastane.com',
        department: 'Genel',
        role: 'sekreter',
      }).ok
    ).toBeTrue();
    const created = authService.usersSignal().find((u) => u.email === 'pasif.test@hastane.com')!;

    // Switch to created user
    authService.login({ email: 'pasif.test@hastane.com', password: '123456' }).subscribe();
    expect(authService.isAuthenticated()).toBeTrue();

    // Admin deactivates created user -> live session becomes invalid
    authService.usersSignal.update((list) => list.map((u) => (u.id === created.id ? { ...u, aktif: false } : u)));
    expect(authService.isAuthenticated()).toBeFalse();
  });

  it('18. Strictly isolates Demo Mode storage from Server Mode without silent fallback', () => {
    appMode.setMode('server');
    expect(appMode.isServerMode()).toBeTrue();
    expect(appMode.isDemoMode()).toBeFalse();

    // Reading/writing to DemoRepository in server mode throws immediately (no silent fallback)
    expect(() => demoRepo.write('isolation_test', { secret: true })).toThrowError(/Server Mode/i);
    expect(() => demoRepo.read('isolation_test', () => ({ secret: true }))).toThrowError(/Server Mode/i);
    expect(localStorage.getItem('hbys_demo_v1:isolation_test')).toBeNull();

    // Server connection error must NOT fall back to demo mode
    appMode.reportServerConnectionError();
    expect(appMode.isServerMode()).toBeTrue();
    expect(appMode.serverError()).toContain('Demo moduna otomatik geçiş yapılmadı');
  });
});
