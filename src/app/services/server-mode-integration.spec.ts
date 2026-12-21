import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AppModeService } from '../core/runtime/app-mode.service';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { AuthService } from './auth.service';
import { HastaService } from '../features/hasta/hasta.service';
import { RandevuService } from '../features/poliklinik/randevu.service';
import { PoliklinikService } from './poliklinik.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { StokService } from './stok.service';
import { InsanKaynaklariService } from './insan-kaynaklari.service';
import { DashboardService } from './dashboard.service';

describe('Server Mode Frontend–Backend HTTP Integration', () => {
  let httpMock: HttpTestingController;
  let appMode: AppModeService;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('hbys_runtime_mode', 'server');
    localStorage.setItem('hbys_api_base_url', 'http://localhost:3001/api');

    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    appMode = TestBed.inject(AppModeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('forbids DemoRepositoryService read/write in Server Mode (no silent fallback)', () => {
    expect(appMode.isServerMode()).toBeTrue();
    const demoRepo = TestBed.inject(DemoRepositoryService);
    expect(() => demoRepo.read('patients', () => [])).toThrowError(/Server Mode/i);
    expect(() => demoRepo.write('patients', [])).toThrowError(/Server Mode/i);
  });

  it('HastaService uses /api/patients and propagates errors without falling back to demo data', () => {
    const hastaService = TestBed.inject(HastaService);
    expect(hastaService.getSnapshot().length).toBe(0);

    let loadedCount = -1;
    hastaService.getTumHastalar().subscribe((list) => (loadedCount = list.length));

    const req = httpMock.expectOne('http://localhost:3001/api/patients');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush([
      {
        id: 'pat_srv_1',
        tcKimlikMasked: '100*****146',
        ad: 'Sunucu',
        soyad: 'Hastası',
        dogumTarihi: '1992-03-10',
        cinsiyet: 'Kadın',
        telefon: '0532 000 1122',
        aktif: true,
        kayitTarihi: '2026-01-01T00:00:00.000Z',
        sonGuncelleme: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(loadedCount).toBe(1);
    expect(hastaService.getSnapshot()[0].id).toBe('pat_srv_1');

    // Network/backend error must fail loudly, never return demo seed data
    let errMsg = '';
    hastaService.getTumHastalar().subscribe({
      next: () => fail('Expected HTTP error to propagate'),
      error: (err: Error) => (errMsg = err.message),
    });
    const failReq = httpMock.expectOne('http://localhost:3001/api/patients');
    failReq.flush({ error: 'Sunucu hatası' }, { status: 500, statusText: 'Server Error' });
    expect(errMsg).toContain('Sunucu hatası');
  });

  it('AuthService login sets CSRF token & sends X-CSRF-Token on admin CRUD', () => {
    const authService = TestBed.inject(AuthService);
    const meReq = httpMock.expectOne('http://localhost:3001/api/auth/me');
    meReq.flush({ error: 'Oturum yok' }, { status: 401, statusText: 'Unauthorized' });

    let loggedInEmail = '';
    authService.login({ email: 'admin@hastane.com', password: 'SecretPassword!2026' }).subscribe((res) => {
      loggedInEmail = res.user.email || '';
    });

    const loginReq = httpMock.expectOne('http://localhost:3001/api/auth/login');
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({
      user: { id: 'usr_admin', name: 'Admin', role: 'admin', email: 'admin@hastane.com', aktif: true },
      permissions: ['admin:manage'],
      csrfToken: 'csrf-token-xyz',
    });
    expect(loggedInEmail).toBe('admin@hastane.com');

    let createOk = false;
    authService
      .createUserServer({
        name: 'Yeni Personel',
        email: 'yeni@hastane.com',
        password: 'StrongServer!User#2026',
        department: 'Poliklinik',
        role: 'sekreter',
      })
      .subscribe((res) => (createOk = res.ok));

    const createReq = httpMock.expectOne('http://localhost:3001/api/admin/users');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.headers.get('X-CSRF-Token')).toBe('csrf-token-xyz');
    expect(createReq.request.body.password).toBe('StrongServer!User#2026');
    createReq.flush({ id: 'usr_new', name: 'Yeni Personel', role: 'sekreter', aktif: true });
    expect(createOk).toBeTrue();

    // Flush refreshAdminData() calls triggered on success
    httpMock.expectOne('http://localhost:3001/api/admin/users').flush([]);
    httpMock.expectOne('http://localhost:3001/api/admin/roles').flush([]);
    httpMock.expectOne('http://localhost:3001/api/admin/audit-logs').flush([]);

    // Password policy rejects empty, short, and known demo passwords before hitting API
    let weakErr = '';
    authService
      .createUserServer({
        name: 'Zayıf',
        email: 'zayif@hastane.com',
        password: 'HbysDemo!2026',
        department: 'Poliklinik',
        role: 'sekreter',
      })
      .subscribe({ error: (e: Error) => (weakErr = e.message) });
    expect(weakErr).toContain('demo');
  });

  it('Clinical & Billing flow maps DTOs, kuruş amounts, and dates accurately', () => {
    const randevuService = TestBed.inject(RandevuService);
    const poliklinikService = TestBed.inject(PoliklinikService);
    const labService = TestBed.inject(LabService);
    const radyolojiService = TestBed.inject(RadyolojiService);
    const faturaService = TestBed.inject(FaturalandirmaService);
    const authService = TestBed.inject(AuthService);

    httpMock.expectOne('http://localhost:3001/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    authService.login({ email: 'dr.ahmet@hastane.com', password: 'SecretPassword!2026' }).subscribe();
    httpMock.expectOne('http://localhost:3001/api/auth/login').flush({
      user: { id: 'usr_dr', name: 'Dr. Ahmet', role: 'doktor', aktif: true },
      permissions: ['muayene:write', 'istem:create'],
      csrfToken: 'csrf-dr',
    });

    // Appointment create
    let apptId = '';
    randevuService
      .randevuKaydet({
        hastaId: 'pat_1',
        doktorId: 'doc_ahmet',
        randevuTarihi: new Date('2027-01-04T09:00:00Z'),
        randevuSaati: '10:00',
      })
      .subscribe((r) => (apptId = r.id));

    const apptReq = httpMock.expectOne('http://localhost:3001/api/appointments');
    expect(apptReq.request.method).toBe('POST');
    apptReq.flush({
      id: 'apt_100',
      hastaId: 'pat_1',
      hastaAdi: 'Deniz Öztürk',
      doktorId: 'doc_ahmet',
      doktorAdi: 'Dr. Ahmet Yılmaz',
      poliklinikId: 'dep_1',
      poliklinikAdi: 'Dahiliye',
      randevuTarihi: '2027-01-04',
      randevuSaati: '10:00',
      durum: 'Bekliyor',
    });
    expect(apptId).toBe('apt_100');

    // Examination & Order
    let examId = '';
    poliklinikService
      .saveMuayene({ hastaId: 'pat_1', randevuId: 'apt_100', sikayet: 'Baş ağrısı', tani: ['Migren'] })
      .subscribe((m) => (examId = m.id));
    const examReq = httpMock.expectOne('http://localhost:3001/api/examinations');
    expect(examReq.request.body.tani).toBe('Migren');
    examReq.flush({ id: 'exm_100', randevuId: 'apt_100', hastaId: 'pat_1', doktorId: 'doc_ahmet', tarih: '2027-01-04T10:05:00Z' });
    expect(examId).toBe('exm_100');

    poliklinikService.createIstem({ hastaId: 'pat_1', muayeneId: 'exm_100', tip: 'Laboratuvar', testAdi: 'Hemogram' }).subscribe();
    const ordReq = httpMock.expectOne('http://localhost:3001/api/orders');
    expect(ordReq.request.body.muayeneId).toBe('exm_100');
    ordReq.flush({ id: 'ord_100', tip: 'Laboratuvar', testAdi: 'Hemogram', durum: 'Bekliyor' });

    // Lab result entry & approval
    labService.saveSonuc('ord_100', { sonuclar: [{ parametre: 'HGB', deger: 14, birim: 'g/dL', referansMin: 12, referansMax: 16, durum: 'Normal' }] }).subscribe();
    httpMock.expectOne('http://localhost:3001/api/lab/orders/ord_100/result').flush({ id: 'lres_100', orderId: 'ord_100', durum: 'Onay Bekliyor' });

    labService.onaylaServic('lres_100').subscribe();
    httpMock.expectOne('http://localhost:3001/api/lab/results/lres_100/approve').flush({ ok: true });

    // Radiology report & approval
    radyolojiService.saveRapor('rad_100', { bulgular: 'Normal', sonuc: 'Patoloji yok' }).subscribe();
    httpMock.expectOne('http://localhost:3001/api/radiology/orders/rad_100/report').flush({ id: 'rpr_100' });
    radyolojiService.onaylaRapor('rad_100').subscribe();
    httpMock.expectOne('http://localhost:3001/api/radiology/orders/rad_100/approve').flush({ ok: true });

    // Invoice mapping (kuruş -> TRY) & payment (TRY -> amountKurus)
    let invoiceTotal = 0;
    faturaService.getFaturalar().subscribe((list) => (invoiceTotal = list[0]?.toplamTutar ?? 0));
    httpMock.expectOne('http://localhost:3001/api/invoices').flush([
      {
        id: 'inv_100',
        faturaNo: 'FTR-2026-100',
        hastaId: 'pat_1',
        hasta: { ad: 'Deniz', soyad: 'Öztürk', tcKimlikMasked: '400*****412' },
        tarih: '2026-01-01T00:00:00Z',
        durum: 'Bekliyor',
        toplamKurus: 25050,
        sigortaTipi: 'Yok',
        sigortaOrani: 0,
        sigortaPayiKurus: 0,
        hastaPayiKurus: 25050,
        odenenKurus: 0,
        kalanKurus: 25050,
        items: [],
        odemeler: [],
      },
    ]);
    expect(invoiceTotal).toBe(250.5);

    faturaService.odemeAl('inv_100', 100.25, 'Nakit').subscribe();
    const payReq = httpMock.expectOne('http://localhost:3001/api/invoices/inv_100/payments');
    expect(payReq.request.body.amountKurus).toBe(10025);
    payReq.flush({ paymentId: 'pay_100' });
  });

  it('Stock, HR & Dashboard use Server Mode APIs with kuruş conversion & idempotency headers', () => {
    const stokService = TestBed.inject(StokService);
    const ikService = TestBed.inject(InsanKaynaklariService);
    const dashboardService = TestBed.inject(DashboardService);
    httpMock.expectOne('http://localhost:3001/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });

    stokService
      .stokHareketiEkle({ stokKalemiId: 'stk_1', hareketTipi: 'Giriş', miktar: 5, idempotencyKey: 'key-1' })
      .subscribe();
    const movReq = httpMock.expectOne('http://localhost:3001/api/stock/movements');
    expect(movReq.request.headers.get('X-Idempotency-Key')).toBe('key-1');
    movReq.flush({
      id: 'stkm_1',
      stokKalemiId: 'stk_1',
      stokKalemiAdi: 'Eldiven',
      hareketTipi: 'Giriş',
      miktar: 5,
      oncekiMiktar: 10,
      yeniMiktar: 15,
      birimFiyatKurus: 4500,
      toplamTutarKurus: 22500,
      tarih: '2026-01-01T00:00:00Z',
      kullanici: 'Depo',
    });

    ikService
      .personelEkle({ sicilNo: 'HB777', ad: 'Test', soyad: 'Personel', email: 't@h.tr', maas: 42500.5 })
      .subscribe();
    const empReq = httpMock.expectOne('http://localhost:3001/api/hr/employees');
    expect(empReq.request.body.maasKurus).toBe(4250050);
    empReq.flush({
      id: 'emp_777',
      sicilNo: 'HB777',
      ad: 'Test',
      soyad: 'Personel',
      email: 't@h.tr',
      pozisyon: 'Personel',
      departman: 'Genel',
      maasKurus: 4250050,
      durum: 'Aktif',
    });

    let revenue = 0;
    dashboardService.getIstatistikler().subscribe((s) => (revenue = s.gelirToplami));
    httpMock.expectOne('http://localhost:3001/api/dashboard/summary').flush({
      klinik: { toplamHasta: 4, bugunkuRandevu: 2, bekleyenRandevu: 1, aktifTetkik: 3 },
      mali: { toplamFaturaKurus: 50000, tahsilEdilenKurus: 32575, kalanBakiyeKurus: 17425 },
      stok: { toplamKalem: 10, kritikKalem: 2 },
      ik: { toplamPersonel: 5, izinliPersonel: 1 },
    });
    expect(revenue).toBe(325.75);
  });
});
