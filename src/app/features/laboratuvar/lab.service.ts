import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { LabIslem, LabSonuc } from '../../models/laboratuvar.model';
import { AuthService } from '../../services/auth.service';
import { FaturalandirmaService } from '../faturalama/faturalama.service';
import { DemoRepositoryService } from '../../core/data/demo-repository.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import { ApiClientService } from '../../core/runtime/api-client.service';
import {
  ApiLabOrderDto,
  mapApiLabOrderToLabIslem,
  mapApiLabOrderToLabSonuc,
} from '../../core/api/hbys-dto.mapper';
import { generateSecureId } from '../../core/utils/format-tr.util';

const DEMO_LAB_ORDERS_KEY = 'lab_orders';
const DEMO_LAB_RESULTS_KEY = 'lab_results';

const ALLOWED_LAB_TRANSITIONS: Record<string, string[]> = {
  Bekliyor: ['Örnek Alındı', 'İşlemde'],
  'Örnek Alındı': ['İşlemde'],
  İşlemde: ['Tamamlandı'],
  Tamamlandı: [],
  Onaylandı: [],
};

@Injectable({
  providedIn: 'root',
})
export class LabService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly authService = inject(AuthService);
  private readonly faturalandirmaService = inject(FaturalandirmaService);

  private labIslemleri: LabIslem[] = [];
  private labSonuclari: LabSonuc[] = [];
  private selectedIslemSubject = new BehaviorSubject<LabIslem | null>(null);
  public selectedIslem$ = this.selectedIslemSubject.asObservable();

  constructor() {
    if (this.appMode.isDemoMode()) {
      this.hydrate();
    }
    this.demoRepo.onReset$.subscribe(() => {
      if (this.appMode.isDemoMode()) {
        this.hydrate();
      }
    });
  }

  private buildInitialOrders(): LabIslem[] {
    return [
      {
        id: '1',
        istemId: 'IST001',
        hastaId: '1',
        hasta: { ad: 'Ahmet', soyad: 'Yılmaz', tcKimlik: '10000000146', yas: 41, cinsiyet: 'Erkek' },
        testAdi: 'Tam Kan Sayımı',
        kategori: 'Hematoloji',
        istenmeTarihi: new Date(),
        doktor: 'Dr. Ahmet Yılmaz',
        departman: 'Dahiliye',
        durum: 'Bekliyor',
        oncelik: 'Normal',
        ornekTipi: 'Kan',
        barkod: 'TKS-SYN-001',
        notlar: 'Sentetik demo istem',
      },
      {
        id: '2',
        istemId: 'IST002',
        hastaId: '2',
        hasta: { ad: 'Fatma', soyad: 'Demir', tcKimlik: '20000000238', yas: 36, cinsiyet: 'Kadın' },
        testAdi: 'Biyokimya Paneli',
        kategori: 'Biyokimya',
        istenmeTarihi: new Date(),
        doktor: 'Dr. Ahmet Yılmaz',
        departman: 'Dahiliye',
        durum: 'Örnek Alındı',
        oncelik: 'Acil',
        ornekTipi: 'Kan',
        barkod: 'BIO-SYN-002',
        notlar: 'Sentetik demo istem',
      },
      {
        id: '3',
        istemId: 'IST003',
        hastaId: '3',
        hasta: { ad: 'Mehmet', soyad: 'Kaya', tcKimlik: '30000000320', yas: 51, cinsiyet: 'Erkek' },
        testAdi: 'İdrar Analizi',
        kategori: 'Mikrobiyoloji',
        istenmeTarihi: new Date(),
        doktor: 'Doç. Dr. Fatma Demir',
        departman: 'Kardiyoloji',
        durum: 'İşlemde',
        oncelik: 'Normal',
        ornekTipi: 'İdrar',
        barkod: 'IDR-SYN-003',
        notlar: '',
      },
      {
        id: '4',
        istemId: 'IST004',
        hastaId: '1',
        hasta: { ad: 'Ahmet', soyad: 'Yılmaz', tcKimlik: '10000000146', yas: 41, cinsiyet: 'Erkek' },
        testAdi: 'HbA1c',
        kategori: 'Biyokimya',
        istenmeTarihi: new Date(),
        doktor: 'Dr. Ahmet Yılmaz',
        departman: 'Dahiliye',
        durum: 'Onaylandı',
        oncelik: 'Normal',
        ornekTipi: 'Kan',
        barkod: 'HBA-SYN-004',
        notlar: 'Sentetik demo istem',
      },
    ];
  }

  private buildInitialResults(): LabSonuc[] {
    return [
      {
        id: '1',
        istemId: 'IST004',
        hastaId: '1',
        testAdi: 'HbA1c',
        kategori: 'Biyokimya',
        ornekTarihi: new Date(),
        sonucTarihi: new Date(),
        sonuclar: [
          {
            parametre: 'HbA1c',
            deger: 5.7,
            birim: '%',
            referansMin: 4.0,
            referansMax: 6.0,
            durum: 'Normal',
            not: 'Sentetik demo referans verisi',
          },
        ],
        doktorYorumu: 'Sentetik demo sonucu (referans aralığında)',
        laborantId: '2',
        laborant: 'Ayşe Kaya',
        durum: 'Onaylandı',
        kritikDegerler: [],
        referansAraligi: '4.0-6.0%',
      },
    ];
  }

  private hydrate(): void {
    this.labIslemleri = this.demoRepo.read<LabIslem[]>(DEMO_LAB_ORDERS_KEY, () => this.buildInitialOrders());
    this.labSonuclari = this.demoRepo.read<LabSonuc[]>(DEMO_LAB_RESULTS_KEY, () => this.buildInitialResults());
  }

  private persist(): void {
    this.demoRepo.write(DEMO_LAB_ORDERS_KEY, this.labIslemleri);
    this.demoRepo.write(DEMO_LAB_RESULTS_KEY, this.labSonuclari);
  }

  private fetchServerLabOrders(): Observable<ApiLabOrderDto[]> {
    return this.api.get<ApiLabOrderDto[]>('/lab/orders').pipe(
      tap((dtos) => {
        this.labIslemleri = dtos.map(mapApiLabOrderToLabIslem);
        this.labSonuclari = dtos
          .map(mapApiLabOrderToLabSonuc)
          .filter((s): s is LabSonuc => s !== null);
      })
    );
  }

  getBekleyenIslemler(): Observable<LabIslem[]> {
    if (this.appMode.isServerMode()) {
      return this.fetchServerLabOrders().pipe(
        map(() =>
          this.labIslemleri.filter((islem) => ['Bekliyor', 'Örnek Alındı', 'İşlemde'].includes(islem.durum))
        )
      );
    }
    return of(this.labIslemleri.filter((islem) => ['Bekliyor', 'Örnek Alındı', 'İşlemde'].includes(islem.durum)));
  }

  getTumIslemler(): Observable<LabIslem[]> {
    if (this.appMode.isServerMode()) {
      return this.fetchServerLabOrders().pipe(map(() => [...this.labIslemleri]));
    }
    return of([...this.labIslemleri]);
  }

  getIslemDetay(islemId: string): Observable<LabIslem | null> {
    if (this.appMode.isServerMode()) {
      return this.getTumIslemler().pipe(map((list) => list.find((i) => i.id === islemId) || null));
    }
    return of(this.labIslemleri.find((i) => i.id === islemId) || null);
  }

  selectIslem(islem: LabIslem): void {
    this.selectedIslemSubject.next(islem);
  }

  updateIslemDurum(islemId: string, yeniDurum: string): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .patch<{ id: string; durum: string }>(`/lab/orders/${encodeURIComponent(islemId)}/status`, {
          durum: yeniDurum,
        })
        .pipe(
          tap(() => {
            const target = this.labIslemleri.find((i) => i.id === islemId);
            if (target) target.durum = yeniDurum as LabIslem['durum'];
          }),
          map(() => true)
        );
    }

    if (!this.authService.isAuthenticated() || !this.authService.hasPermission('lab:process')) {
      return of(false);
    }
    const islem = this.labIslemleri.find((i) => i.id === islemId);
    if (!islem) return of(false);

    const allowed = ALLOWED_LAB_TRANSITIONS[islem.durum] ?? [];
    if (!allowed.includes(yeniDurum)) {
      return of(false);
    }
    // Cannot mark Tamamlandı without entered result
    if (yeniDurum === 'Tamamlandı') {
      const hasResult = this.labSonuclari.some((s) => s.istemId === islem.istemId && s.sonuclar.length > 0);
      if (!hasResult) return of(false);
    }

    islem.durum = yeniDurum as LabIslem['durum'];
    this.persist();
    return of(true);
  }

  enqueueFromPoliklinik(istem: {
    istemId: string;
    hastaId: string;
    hastaAdi: string;
    hastaTcKimlik?: string;
    muayeneId?: string;
    testAdi: string;
    kategori: string;
    acilDurum: boolean;
    doktorAdi: string;
    doktorNotu?: string;
  }): LabIslem {
    const duplicate = this.labIslemleri.find(
      (i) =>
        i.hastaId === istem.hastaId &&
        i.testAdi === istem.testAdi &&
        ((i as LabIslem & { muayeneId?: string }).muayeneId || '') === (istem.muayeneId || '') &&
        i.durum !== 'Tamamlandı' &&
        i.durum !== 'Onaylandı'
    );
    if (duplicate) {
      return duplicate;
    }

    const parts = istem.hastaAdi.trim().split(/\s+/);
    const yeniIslem: LabIslem & { muayeneId?: string } = {
      id: generateSecureId('lab'),
      istemId: istem.istemId,
      hastaId: istem.hastaId,
      muayeneId: istem.muayeneId,
      hasta: {
        ad: parts[0] || 'Hasta',
        soyad: parts.slice(1).join(' ') || '',
        tcKimlik: istem.hastaTcKimlik || '00000000000',
        yas: 35,
        cinsiyet: 'Belirtilmedi',
      },
      testAdi: istem.testAdi,
      kategori: istem.kategori || 'Biyokimya',
      istenmeTarihi: new Date(),
      doktor: istem.doktorAdi,
      departman: 'Poliklinik',
      durum: 'Bekliyor',
      oncelik: istem.acilDurum ? 'Acil' : 'Normal',
      ornekTipi: 'Kan',
      barkod: this.getBarkod(),
      notlar: istem.doktorNotu,
    };

    this.labIslemleri.unshift(yeniIslem);
    this.persist();
    return yeniIslem;
  }

  saveSonuc(islemId: string, sonucData: { sonuclar?: LabSonuc['sonuclar']; doktorYorumu?: string; kritikDegerler?: string[]; referansAraligi?: string }): Observable<LabSonuc> {
    const sonuclar = Array.isArray(sonucData.sonuclar) ? sonucData.sonuclar : [];
    if (sonuclar.length === 0) {
      return throwError(() => new Error('En az bir test sonucu parametresi girilmelidir.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ id: string; orderId: string; durum: string }>(`/lab/orders/${encodeURIComponent(islemId)}/result`, {
          sonuclar,
          doktorYorumu: sonucData.doktorYorumu || '',
        })
        .pipe(
          map((res) => {
            const islem = this.labIslemleri.find((i) => i.id === islemId);
            const activeUser = this.authService.getCurrentUser();
            const created: LabSonuc = {
              id: res.id,
              istemId: islemId,
              hastaId: islem?.hastaId || '',
              testAdi: islem?.testAdi || '',
              kategori: islem?.kategori || 'Biyokimya',
              ornekTarihi: islem?.istenmeTarihi || new Date(),
              sonucTarihi: new Date(),
              sonuclar,
              doktorYorumu: sonucData.doktorYorumu || '',
              laborantId: activeUser?.id || '',
              laborant: activeUser?.name || '',
              durum: 'Onay Bekliyor',
              kritikDegerler: sonucData.kritikDegerler || [],
              referansAraligi: sonucData.referansAraligi || '',
            };
            this.labSonuclari = [created, ...this.labSonuclari.filter((s) => s.id !== created.id)];
            if (islem) islem.durum = 'Tamamlandı';
            return created;
          })
        );
    }

    if (!this.authService.isAuthenticated() || !this.authService.hasPermission('lab:process')) {
      return throwError(() => new Error('Laboratuvar sonucu girmek için yetkili oturum zorunludur.'));
    }

    const islem = this.labIslemleri.find((i) => i.id === islemId);
    if (!islem) {
      return throwError(() => new Error('Laboratuvar işlemi bulunamadı.'));
    }
    if (islem.durum === 'Onaylandı') {
      return throwError(() => new Error('Onaylanmış laboratuvar sonucu doğrudan değiştirilemez.'));
    }

    const activeUser = this.authService.getCurrentUser()!;
    const yeniSonuc: LabSonuc = {
      id: generateSecureId('lres'),
      istemId: islem.istemId,
      hastaId: islem.hastaId,
      testAdi: islem.testAdi,
      kategori: islem.kategori,
      ornekTarihi: islem.istenmeTarihi,
      sonucTarihi: new Date(),
      sonuclar,
      doktorYorumu: sonucData.doktorYorumu || '',
      laborantId: activeUser.id,
      laborant: activeUser.name,
      durum: 'Onay Bekliyor',
      kritikDegerler: sonucData.kritikDegerler || [],
      referansAraligi: sonucData.referansAraligi || '',
    };

    this.labSonuclari.push(yeniSonuc);
    islem.durum = 'Tamamlandı';
    this.persist();
    return of(yeniSonuc);
  }

  onaylaServic(sonucId: string): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api.post<{ ok: boolean }>(`/lab/results/${encodeURIComponent(sonucId)}/approve`, {}).pipe(
        tap(() => {
          const sonuc = this.labSonuclari.find((s) => s.id === sonucId);
          if (sonuc) {
            sonuc.durum = 'Onaylandı';
            const ord = this.labIslemleri.find((i) => i.id === sonuc.istemId || i.istemId === sonuc.istemId);
            if (ord) ord.durum = 'Onaylandı';
          }
        }),
        map(() => true)
      );
    }

    // Strictly require authenticated user with lab:approve (no null bypass!)
    if (!this.authService.isAuthenticated() || !this.authService.hasPermission('lab:approve')) {
      return of(false);
    }

    const sonuc = this.labSonuclari.find((s) => s.id === sonucId);
    if (!sonuc || !Array.isArray(sonuc.sonuclar) || sonuc.sonuclar.length === 0) {
      return of(false);
    }
    if (sonuc.durum === 'Onaylandı') {
      return of(false);
    }

    sonuc.durum = 'Onaylandı';
    const relatedOrder = this.labIslemleri.find((i) => i.istemId === sonuc.istemId);
    if (relatedOrder) {
      relatedOrder.durum = 'Onaylandı';
    }
    this.persist();

    this.faturalandirmaService.addBillableAction({
      referenceId: `lab:${sonuc.id}`,
      hastaId: sonuc.hastaId,
      hizmetAdi: sonuc.testAdi,
      kategori: 'Test',
      tutar: 185,
    });
    return of(true);
  }

  getApprovedSonuclarByHasta(hastaId: string): LabSonuc[] {
    return this.labSonuclari.filter((s) => s.hastaId === hastaId && s.durum === 'Onaylandı');
  }

  getSonuclar(): Observable<LabSonuc[]> {
    if (this.appMode.isServerMode()) {
      return this.fetchServerLabOrders().pipe(map(() => [...this.labSonuclari]));
    }
    return of([...this.labSonuclari]);
  }

  getLabIslemleri(): Observable<LabIslem[]> {
    return this.getTumIslemler();
  }

  getTestParametreleri(testAdi: string): Array<{ parametre: string; birim: string; referansMin: number; referansMax: number }> {
    const parametreler: Record<string, Array<{ parametre: string; birim: string; referansMin: number; referansMax: number }>> = {
      'Tam Kan Sayımı': [
        { parametre: 'Hemoglobin', birim: 'g/dL', referansMin: 12.0, referansMax: 16.0 },
        { parametre: 'Hematokrit', birim: '%', referansMin: 36.0, referansMax: 46.0 },
        { parametre: 'Lökosit', birim: '/mm³', referansMin: 4000, referansMax: 11000 },
        { parametre: 'Trombosit', birim: '/mm³', referansMin: 150000, referansMax: 450000 },
      ],
      'Biyokimya Paneli': [
        { parametre: 'Glukoz', birim: 'mg/dL', referansMin: 70, referansMax: 100 },
        { parametre: 'Kreatinin', birim: 'mg/dL', referansMin: 0.6, referansMax: 1.2 },
        { parametre: 'ALT', birim: 'U/L', referansMin: 7, referansMax: 56 },
        { parametre: 'AST', birim: 'U/L', referansMin: 10, referansMax: 40 },
      ],
      'İdrar Analizi': [
        { parametre: 'Protein', birim: 'mg/dL', referansMin: 0, referansMax: 15 },
        { parametre: 'Glukoz', birim: 'mg/dL', referansMin: 0, referansMax: 15 },
        { parametre: 'Lökosit', birim: '/hpf', referansMin: 0, referansMax: 5 },
        { parametre: 'Eritrosit', birim: '/hpf', referansMin: 0, referansMax: 3 },
      ],
      HbA1c: [{ parametre: 'HbA1c', birim: '%', referansMin: 4.0, referansMax: 6.0 }],
    };
    return parametreler[testAdi] || [];
  }

  getBarkod(): string {
    return `LAB-${generateSecureId('b').slice(-8).toUpperCase()}`;
  }
}
