import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import { ApiRadiologyOrderDto, mapApiRadOrderToRadyolojiIstek } from '../core/api/hbys-dto.mapper';
import { generateSecureId } from '../core/utils/format-tr.util';
import {
  RadyolojiIstek,
  RadyolojiTetkikTuru,
  RadyolojiOncelik,
  RadyolojiDurum,
  RadyolojiPersonel,
  RadyolojiCihaz,
  RadyolojiRandevu,
  RadyolojiIstatistik,
  RadyolojiRapor,
  RadyolojiUzmanlik,
  CihazDurum,
  RandevuDurum,
  TETKIK_HAZIRLIK_TALIMATLARI,
} from '../models/radyoloji.model';

const DEMO_RAD_ORDERS_KEY = 'rad_orders';

const ALLOWED_RAD_TRANSITIONS: Record<RadyolojiDurum, RadyolojiDurum[]> = {
  [RadyolojiDurum.ISTEK_VERILDI]: [RadyolojiDurum.RANDEVU_VERILDI, RadyolojiDurum.CEKIM_DEVAM_EDIYOR, RadyolojiDurum.IPTAL],
  [RadyolojiDurum.RANDEVU_VERILDI]: [RadyolojiDurum.HASTA_CAGRILDI, RadyolojiDurum.CEKIM_DEVAM_EDIYOR, RadyolojiDurum.IPTAL],
  [RadyolojiDurum.HASTA_CAGRILDI]: [RadyolojiDurum.CEKIM_DEVAM_EDIYOR, RadyolojiDurum.IPTAL],
  [RadyolojiDurum.CEKIM_DEVAM_EDIYOR]: [RadyolojiDurum.CEKIM_TAMAMLANDI, RadyolojiDurum.IPTAL],
  [RadyolojiDurum.CEKIM_TAMAMLANDI]: [RadyolojiDurum.RAPOR_YAZILIYOR],
  [RadyolojiDurum.RAPOR_YAZILIYOR]: [RadyolojiDurum.RAPOR_TAMAMLANDI],
  [RadyolojiDurum.RAPOR_TAMAMLANDI]: [RadyolojiDurum.TESLIM_EDILDI],
  [RadyolojiDurum.TESLIM_EDILDI]: [],
  [RadyolojiDurum.IPTAL]: [],
};

@Injectable({
  providedIn: 'root',
})
export class RadyolojiService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly authService = inject(AuthService);
  private readonly faturalandirmaService = inject(FaturalandirmaService);

  private radyolojiIstekleri: RadyolojiIstek[] = [];

  private readonly personel: RadyolojiPersonel[] = [
    {
      id: 'RAD001',
      ad: 'Mehmet',
      soyad: 'Özkan',
      unvan: 'Radyoloji Uzmanı',
      uzmanlik: [RadyolojiUzmanlik.GENEL_RADYOLOJI, RadyolojiUzmanlik.TORAKS_RADYOLOJI],
      aktif: true,
      telefon: '0532 111 1111',
      email: 'mehmet.ozkan@hastane.com',
    },
    {
      id: 'TEK001',
      ad: 'Caner',
      soyad: 'Yıldız',
      unvan: 'Radyoloji Teknisyeni',
      uzmanlik: [RadyolojiUzmanlik.GENEL_RADYOLOJI],
      aktif: true,
      telefon: '0532 111 1113',
      email: 'caner.yildiz@hastane.com',
    },
  ];

  private readonly cihazlar: RadyolojiCihaz[] = [
    {
      id: 'CIH001',
      ad: 'BT Scanner 1',
      marka: 'Siemens',
      model: 'Somatom Definition AS',
      seriNo: 'SIE-2024-001',
      tip: RadyolojiTetkikTuru.BT,
      lokasyon: 'Radyoloji - Kat 1',
      durum: CihazDurum.AKTIF,
      sonBakimTarihi: new Date('2025-07-01'),
      sonKalibrasyon: new Date('2025-07-10'),
      aktif: true,
    },
    {
      id: 'CIH002',
      ad: 'MR Scanner 1',
      marka: 'GE Healthcare',
      model: 'Signa Explorer',
      seriNo: 'GE-2024-002',
      tip: RadyolojiTetkikTuru.MR,
      lokasyon: 'Radyoloji - Kat 2',
      durum: CihazDurum.AKTIF,
      sonBakimTarihi: new Date('2025-06-28'),
      sonKalibrasyon: new Date('2025-07-05'),
      aktif: true,
    },
    {
      id: 'CIH003',
      ad: 'Röntgen Cihazı 1',
      marka: 'Philips',
      model: 'DigitalDiagnost C90',
      seriNo: 'PHI-2024-003',
      tip: RadyolojiTetkikTuru.DIREKT_GRAFI,
      lokasyon: 'Radyoloji - Kat 1',
      durum: CihazDurum.AKTIF,
      sonBakimTarihi: new Date('2025-07-05'),
      sonKalibrasyon: new Date('2025-07-12'),
      aktif: true,
    },
  ];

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

  private buildInitialOrders(): RadyolojiIstek[] {
    return [
      {
        id: 'RAD001',
        hastaId: '1',
        hastaAdi: 'Ahmet Yılmaz',
        hastaTcKimlik: '10000000146',
        doktorId: '1',
        doktorAdi: 'Dr. Ahmet Yılmaz',
        poliklinikAdi: 'Dahiliye',
        istekTarihi: new Date(),
        istekSaati: '09:30',
        tetkikTuru: RadyolojiTetkikTuru.BT,
        tetkikAdi: 'Toraks BT',
        klinikBilgi: 'Sentetik demo klinik bilgi',
        onTani: 'Sentetik demo ön tanı',
        oncelik: RadyolojiOncelik.ACIL,
        durum: RadyolojiDurum.RAPOR_TAMAMLANDI,
        maliyet: 650,
        odemeDurum: 'Bekliyor',
        rapor: {
          id: 'RPR-SEED-1',
          istekId: 'RAD001',
          raporTarihi: new Date(),
          raporlayanDoktorId: '6',
          raporlayanDoktor: 'Caner Yıldız',
          bulgu: 'Sentetik demo toraks bulguları normal sınırlarda.',
          sonuc: 'Sentetik demo raporu: patoloji izlenmedi.',
          kritikBulgu: false,
          acilDurum: true,
          onayDurum: 'Onaylandı',
          onayTarihi: new Date(),
        },
      },
      {
        id: 'RAD002',
        hastaId: '2',
        hastaAdi: 'Fatma Demir',
        hastaTcKimlik: '20000000238',
        doktorId: '2',
        doktorAdi: 'Doç. Dr. Fatma Demir',
        poliklinikAdi: 'Kardiyoloji',
        istekTarihi: new Date(),
        istekSaati: '10:15',
        tetkikTuru: RadyolojiTetkikTuru.MR,
        tetkikAdi: 'Kalp MR',
        klinikBilgi: 'Sentetik demo klinik bilgi',
        onTani: 'Kardiyak değerlendirme',
        oncelik: RadyolojiOncelik.NORMAL,
        durum: RadyolojiDurum.RANDEVU_VERILDI,
        maliyet: 1200,
        odemeDurum: 'Bekliyor',
      },
      {
        id: 'RAD003',
        hastaId: '3',
        hastaAdi: 'Mehmet Kaya',
        hastaTcKimlik: '30000000320',
        doktorId: '3',
        doktorAdi: 'Prof. Dr. Mehmet Özkan',
        poliklinikAdi: 'Ortopedi',
        istekTarihi: new Date(),
        istekSaati: '11:00',
        tetkikTuru: RadyolojiTetkikTuru.DIREKT_GRAFI,
        tetkikAdi: 'Diz Grafisi (AP-Lateral)',
        klinikBilgi: 'Diz ağrısı',
        onTani: 'Eklem değerlendirmesi',
        oncelik: RadyolojiOncelik.NORMAL,
        durum: RadyolojiDurum.CEKIM_TAMAMLANDI,
        maliyet: 220,
        odemeDurum: 'Bekliyor',
      },
    ];
  }

  private hydrate(): void {
    this.radyolojiIstekleri = this.demoRepo.read<RadyolojiIstek[]>(DEMO_RAD_ORDERS_KEY, () => this.buildInitialOrders());
  }

  private persist(): void {
    this.demoRepo.write(DEMO_RAD_ORDERS_KEY, this.radyolojiIstekleri);
  }

  getRadyolojiIstekleri(): Observable<RadyolojiIstek[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiRadiologyOrderDto[]>('/radiology/orders').pipe(
        map((rows) => rows.map(mapApiRadOrderToRadyolojiIstek)),
        tap((mapped) => {
          this.radyolojiIstekleri = mapped;
        })
      );
    }
    return of([...this.radyolojiIstekleri]);
  }

  getRadyolojiIstekById(id: string): Observable<RadyolojiIstek | undefined> {
    if (this.appMode.isServerMode()) {
      return this.getRadyolojiIstekleri().pipe(map((list) => list.find((i) => i.id === id)));
    }
    return of(this.radyolojiIstekleri.find((i) => i.id === id));
  }

  radyolojiIstekEkle(istek: Partial<RadyolojiIstek>): Observable<RadyolojiIstek> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ id: string; testAdi: string; durum: string }>('/orders', {
          hastaId: istek.hastaId,
          tip: 'Radyoloji',
          kategori: String(istek.tetkikTuru || 'Radyoloji'),
          testAdi: istek.tetkikAdi || '',
          acilDurum: istek.oncelik === RadyolojiOncelik.ACIL,
          doktorNotu: istek.klinikBilgi || istek.aciklama,
        })
        .pipe(
          map((res) => ({
            id: res.id,
            hastaId: istek.hastaId || '',
            hastaAdi: istek.hastaAdi || '',
            hastaTcKimlik: istek.hastaTcKimlik || '',
            doktorId: istek.doktorId || '',
            doktorAdi: istek.doktorAdi || '',
            poliklinikAdi: istek.poliklinikAdi || 'Radyoloji',
            istekTarihi: new Date(),
            istekSaati: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
            tetkikTuru: istek.tetkikTuru || RadyolojiTetkikTuru.DIREKT_GRAFI,
            tetkikAdi: res.testAdi,
            klinikBilgi: istek.klinikBilgi || '',
            onTani: istek.onTani || '',
            oncelik: istek.oncelik || RadyolojiOncelik.NORMAL,
            durum: RadyolojiDurum.ISTEK_VERILDI,
            maliyet: istek.maliyet || 220,
            odemeDurum: 'Bekliyor',
          }))
        );
    }

    const yeniIstek: RadyolojiIstek = {
      id: generateSecureId('rad'),
      hastaId: istek.hastaId || '',
      hastaAdi: istek.hastaAdi || '',
      hastaTcKimlik: istek.hastaTcKimlik || '',
      doktorId: istek.doktorId || '',
      doktorAdi: istek.doktorAdi || '',
      poliklinikAdi: istek.poliklinikAdi || 'Poliklinik',
      istekTarihi: new Date(),
      istekSaati: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      tetkikTuru: istek.tetkikTuru || RadyolojiTetkikTuru.DIREKT_GRAFI,
      tetkikAdi: istek.tetkikAdi || '',
      klinikBilgi: istek.klinikBilgi || '',
      onTani: istek.onTani || '',
      aciklama: istek.aciklama,
      oncelik: istek.oncelik || RadyolojiOncelik.NORMAL,
      durum: RadyolojiDurum.ISTEK_VERILDI,
      maliyet: istek.maliyet || 220,
      odemeYontem: istek.odemeYontem,
      odemeDurum: istek.odemeDurum || 'Bekliyor',
    };

    this.radyolojiIstekleri.unshift(yeniIstek);
    this.persist();
    return of(yeniIstek);
  }

  enqueueFromPoliklinik(istem: {
    hastaId: string;
    hastaAdi: string;
    hastaTcKimlik?: string;
    muayeneId?: string;
    testAdi: string;
    acilDurum: boolean;
    doktorId: string;
    doktorAdi: string;
    poliklinikAdi?: string;
    doktorNotu?: string;
  }): RadyolojiIstek {
    const duplicate = this.radyolojiIstekleri.find(
      (i) =>
        i.hastaId === istem.hastaId &&
        i.tetkikAdi === istem.testAdi &&
        ((i as RadyolojiIstek & { muayeneId?: string }).muayeneId || '') === (istem.muayeneId || '') &&
        i.durum !== RadyolojiDurum.RAPOR_TAMAMLANDI &&
        i.durum !== RadyolojiDurum.TESLIM_EDILDI &&
        i.durum !== RadyolojiDurum.IPTAL
    );
    if (duplicate) {
      return duplicate;
    }

    const tetkikTuru = this.mapTetkikTuru(istem.testAdi);
    const yeniIstek: RadyolojiIstek & { muayeneId?: string } = {
      id: generateSecureId('rad'),
      hastaId: istem.hastaId,
      muayeneId: istem.muayeneId,
      hastaAdi: istem.hastaAdi,
      hastaTcKimlik: istem.hastaTcKimlik || '00000000000',
      doktorId: istem.doktorId,
      doktorAdi: istem.doktorAdi,
      poliklinikAdi: istem.poliklinikAdi || 'Poliklinik',
      istekTarihi: new Date(),
      istekSaati: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      tetkikTuru,
      tetkikAdi: istem.testAdi,
      klinikBilgi: istem.doktorNotu || 'Poliklinik istemi',
      onTani: 'Klinik değerlendirme',
      aciklama: istem.doktorNotu,
      oncelik: istem.acilDurum ? RadyolojiOncelik.ACIL : RadyolojiOncelik.NORMAL,
      durum: RadyolojiDurum.ISTEK_VERILDI,
      maliyet: 350,
      odemeDurum: 'Bekliyor',
    };

    this.radyolojiIstekleri.unshift(yeniIstek);
    this.persist();
    return yeniIstek;
  }

  getApprovedByHasta(hastaId: string): RadyolojiIstek[] {
    return this.radyolojiIstekleri.filter(
      (i) =>
        i.hastaId === hastaId &&
        i.rapor?.onayDurum === 'Onaylandı' &&
        (i.durum === RadyolojiDurum.RAPOR_TAMAMLANDI || i.durum === RadyolojiDurum.TESLIM_EDILDI)
    );
  }

  private mapTetkikTuru(testAdi: string): RadyolojiTetkikTuru {
    const lower = testAdi.toLowerCase();
    if (lower.includes('tomografi') || lower.includes('bt')) return RadyolojiTetkikTuru.BT;
    if (lower.includes('mri') || lower.includes('mr')) return RadyolojiTetkikTuru.MR;
    if (lower.includes('usg') || lower.includes('ultrason')) return RadyolojiTetkikTuru.ULTRASON;
    return RadyolojiTetkikTuru.DIREKT_GRAFI;
  }

  saveRapor(id: string, raporBilgi: { bulgular: string; sonuc: string; oneriler?: string }): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ id: string }>(`/radiology/orders/${encodeURIComponent(id)}/report`, {
          bulgular: raporBilgi.bulgular,
          sonuc: raporBilgi.sonuc,
          oneriler: raporBilgi.oneriler || '',
        })
        .pipe(map(() => true));
    }

    if (!this.authService.isAuthenticated() || !this.authService.hasPermission('radyoloji:process')) {
      return of(false);
    }
    const bulgular = (raporBilgi.bulgular || '').trim();
    const sonuc = (raporBilgi.sonuc || '').trim();
    if (!bulgular || !sonuc) {
      return of(false);
    }

    const istek = this.radyolojiIstekleri.find((i) => i.id === id);
    if (!istek) return of(false);
    if (istek.rapor?.onayDurum === 'Onaylandı') {
      return of(false);
    }

    const activeUser = this.authService.getCurrentUser()!;
    istek.durum = RadyolojiDurum.RAPOR_YAZILIYOR;
    istek.rapor = {
      id: generateSecureId('rpr'),
      istekId: istek.id,
      raporlayanDoktorId: activeUser.id,
      raporlayanDoktor: activeUser.name,
      raporTarihi: new Date(),
      bulgu: bulgular,
      sonuc,
      oneri: raporBilgi.oneriler,
      kritikBulgu: false,
      acilDurum: istek.oncelik !== RadyolojiOncelik.NORMAL,
      onayDurum: 'Taslak',
      teknikBilgi: { cihazBilgi: 'Genel', parametreler: 'Standart', kontrastMadde: false },
    };
    this.persist();
    return of(true);
  }

  onaylaRapor(id: string): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ ok: boolean }>(`/radiology/orders/${encodeURIComponent(id)}/approve`, {})
        .pipe(map(() => true));
    }

    if (!this.authService.isAuthenticated() || !this.authService.hasPermission('radyoloji:approve')) {
      return of(false);
    }
    const istek = this.radyolojiIstekleri.find((i) => i.id === id);
    if (!istek) return of(false);

    // Cannot approve without a written radiology report
    if (!istek.rapor || !istek.rapor.bulgu?.trim() || !istek.rapor.sonuc?.trim()) {
      return of(false);
    }
    if (istek.rapor.onayDurum === 'Onaylandı') {
      return of(false);
    }

    istek.rapor.onayDurum = 'Onaylandı';
    istek.rapor.onayTarihi = new Date();
    istek.durum = RadyolojiDurum.RAPOR_TAMAMLANDI;
    this.persist();

    this.faturalandirmaService.addBillableAction({
      referenceId: `rad:${istek.id}`,
      hastaId: istek.hastaId,
      hastaAdi: istek.hastaAdi,
      hastaTcKimlik: istek.hastaTcKimlik,
      hizmetAdi: istek.tetkikAdi,
      kategori: 'Test',
      tutar: istek.maliyet || 350,
    });
    return of(true);
  }

  istekDurumGuncelle(id: string, durum: RadyolojiDurum): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .patch<{ id: string; durum: string }>(`/radiology/orders/${encodeURIComponent(id)}/status`, {
          durum,
        })
        .pipe(map(() => true));
    }

    const requiresApproval = durum === RadyolojiDurum.RAPOR_TAMAMLANDI || durum === RadyolojiDurum.TESLIM_EDILDI;
    if (!this.authService.isAuthenticated()) {
      return of(false);
    }
    if (requiresApproval && !this.authService.hasPermission('radyoloji:approve')) {
      return of(false);
    }
    if (!requiresApproval && !this.authService.hasPermission('radyoloji:process')) {
      return of(false);
    }

    const istek = this.radyolojiIstekleri.find((i) => i.id === id);
    if (!istek) return of(false);

    // Enforce controlled state machine and report existence before completion
    const allowed = ALLOWED_RAD_TRANSITIONS[istek.durum] ?? [];
    if (!allowed.includes(durum)) {
      return of(false);
    }
    if (durum === RadyolojiDurum.RAPOR_TAMAMLANDI) {
      if (!istek.rapor || !istek.rapor.bulgu?.trim() || !istek.rapor.sonuc?.trim()) {
        return of(false);
      }
      istek.rapor.onayDurum = 'Onaylandı';
      istek.rapor.onayTarihi = new Date();
    }

    istek.durum = durum;
    this.persist();

    if (durum === RadyolojiDurum.RAPOR_TAMAMLANDI) {
      this.faturalandirmaService.addBillableAction({
        referenceId: `rad:${istek.id}`,
        hastaId: istek.hastaId,
        hastaAdi: istek.hastaAdi,
        hastaTcKimlik: istek.hastaTcKimlik,
        hizmetAdi: istek.tetkikAdi,
        kategori: 'Test',
        tutar: istek.maliyet || 350,
      });
    }
    return of(true);
  }

  getPersonel(): Observable<RadyolojiPersonel[]> {
    return of(this.personel);
  }

  getRadyologlar(): Observable<RadyolojiPersonel[]> {
    return of(this.personel.filter((p) => p.unvan.includes('Uzman')));
  }

  getTeknisyenler(): Observable<RadyolojiPersonel[]> {
    return of(this.personel.filter((p) => p.unvan.includes('Teknisyen')));
  }

  getCihazlar(): Observable<RadyolojiCihaz[]> {
    return of(this.cihazlar);
  }

  getAktifCihazlar(): Observable<RadyolojiCihaz[]> {
    return of(this.cihazlar.filter((c) => c.aktif && c.durum === CihazDurum.AKTIF));
  }

  getCihazByTetkikTuru(tetkikTuru: RadyolojiTetkikTuru): Observable<RadyolojiCihaz[]> {
    return of(this.cihazlar.filter((c) => c.tip === tetkikTuru && c.aktif && c.durum === CihazDurum.AKTIF));
  }

  randevuOlustur(randevu: Partial<RadyolojiRandevu>): Observable<RadyolojiRandevu> {
    const yeniRandevu: RadyolojiRandevu = {
      id: generateSecureId('rran'),
      hastaId: randevu.hastaId || '',
      hastaAdi: randevu.hastaAdi || '',
      tetkikTuru: randevu.tetkikTuru || RadyolojiTetkikTuru.DIREKT_GRAFI,
      tarih: randevu.tarih || new Date(),
      saat: randevu.saat || '09:00',
      cihazId: randevu.cihazId || 'CIH001',
      teknisyenId: randevu.teknisyenId || 'TEK001',
      hazirlikTalimati: TETKIK_HAZIRLIK_TALIMATLARI[randevu.tetkikTuru || RadyolojiTetkikTuru.DIREKT_GRAFI],
      durum: RandevuDurum.BEKLIYOR,
      notlar: randevu.notlar,
    };
    return of(yeniRandevu);
  }

  raporOlustur(rapor: Partial<RadyolojiRapor>): Observable<RadyolojiRapor> {
    const yeniRapor: RadyolojiRapor = {
      id: generateSecureId('rpr'),
      istekId: rapor.istekId || '',
      raporTarihi: new Date(),
      raporlayanDoktorId: rapor.raporlayanDoktorId || '',
      raporlayanDoktor: rapor.raporlayanDoktor || '',
      bulgu: rapor.bulgu || '',
      sonuc: rapor.sonuc || '',
      oneri: rapor.oneri,
      kritikBulgu: rapor.kritikBulgu || false,
      acilDurum: rapor.acilDurum || false,
      karsilastirma: rapor.karsilastirma,
      teknikBilgi: rapor.teknikBilgi,
      onayDurum: 'Taslak',
    };
    return of(yeniRapor);
  }

  istekAra(kriterler: Record<string, any>): Observable<RadyolojiIstek[]> {
    let sonuclar = [...this.radyolojiIstekleri];
    if (kriterler['hastaAdi']) {
      const arama = String(kriterler['hastaAdi']).toLowerCase();
      sonuclar = sonuclar.filter(
        (i) => i.hastaAdi.toLowerCase().includes(arama) || i.hastaTcKimlik.includes(arama)
      );
    }
    if (kriterler['tetkikTuru']) {
      sonuclar = sonuclar.filter((i) => i.tetkikTuru === kriterler['tetkikTuru']);
    }
    if (kriterler['durum']) {
      sonuclar = sonuclar.filter((i) => i.durum === kriterler['durum']);
    }
    return of(sonuclar);
  }

  getIstatistikler(): Observable<RadyolojiIstatistik> {
    const todayStr = new Date().toDateString();
    const turMap = new Map<string, number>();
    for (const i of this.radyolojiIstekleri) {
      turMap.set(i.tetkikTuru, (turMap.get(i.tetkikTuru) ?? 0) + 1);
    }
    return of({
      gunlukTetkikSayisi: this.radyolojiIstekleri.filter((i) => new Date(i.istekTarihi).toDateString() === todayStr).length,
      bekleyenIstek: this.radyolojiIstekleri.filter(
        (i) => i.durum === RadyolojiDurum.ISTEK_VERILDI || i.durum === RadyolojiDurum.RANDEVU_VERILDI
      ).length,
      tamamlananIstek: this.radyolojiIstekleri.filter(
        (i) => i.durum === RadyolojiDurum.RAPOR_TAMAMLANDI || i.durum === RadyolojiDurum.TESLIM_EDILDI
      ).length,
      kritikBulgu: this.radyolojiIstekleri.filter((i) => i.rapor?.kritikBulgu).length,
      gelirToplami: this.radyolojiIstekleri
        .filter((i) => i.odemeDurum === 'Ödendi')
        .reduce((toplam, i) => toplam + (i.maliyet || 0), 0),
      cihazKullanimi: this.cihazlar.map((c) => ({
        cihazAdi: c.ad,
        kullanim: this.radyolojiIstekleri.filter((i) => i.tetkikTuru === c.tip).length,
        kapasite: 20,
      })),
      populerTetkikler: Array.from(turMap.entries()).map(([tetkikAdi, sayi]) => ({ tetkikAdi, sayi })),
    });
  }

  getHazirlikTalimati(tetkikTuru: RadyolojiTetkikTuru): string {
    return TETKIK_HAZIRLIK_TALIMATLARI[tetkikTuru];
  }
}
