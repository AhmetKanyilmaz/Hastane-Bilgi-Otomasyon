import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Fatura, FaturaItem, OdemeKaydi, SGKBildirim, MaliRapor } from '../../models/fatura.model';
import { HastaService } from '../hasta/hasta.service';
import { AuthService } from '../../services/auth.service';
import { DemoRepositoryService } from '../../core/data/demo-repository.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import { ApiClientService } from '../../core/runtime/api-client.service';
import { ApiInvoiceDto, mapApiInvoiceToFatura } from '../../core/api/hbys-dto.mapper';
import { generateSecureId, tryToKurus } from '../../core/utils/format-tr.util';

const DEMO_INVOICES_KEY = 'invoices';
const DEMO_BILLING_REFS_KEY = 'billing_refs';
const DEMO_SGK_KEY = 'sgk_demo_notifications';

export interface DemoInsuranceRules {
  SGK: number;
  Özel: number;
  Yok: number;
}

export interface ServiceCatalogEntry {
  kod: string;
  ad: string;
  fiyat: number;
  fiyatKurus: number;
  kategori: FaturaItem['kategori'];
}

@Injectable({
  providedIn: 'root',
})
export class FaturalandirmaService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly hastaService = inject(HastaService);
  private readonly authService = inject(AuthService);

  private billableActionsSubject = new BehaviorSubject<unknown[]>([]);
  public billableActions$ = this.billableActionsSubject.asObservable();

  private faturalar: Fatura[] = [];
  private processedRefs: string[] = [];
  private sgkBildirimleri: SGKBildirim[] = [];

  /** Configurable synthetic demo insurance coverage rules (not real SGK/MEDULA integration). */
  public insuranceRules: DemoInsuranceRules = {
    SGK: 60,
    Özel: 80,
    Yok: 0,
  };

  private readonly hizmetKatalogu: ServiceCatalogEntry[] = [
    { kod: 'MUY001', ad: 'Poliklinik Muayenesi', fiyat: 250, fiyatKurus: 25000, kategori: 'Muayene' },
    { kod: 'MUY002', ad: 'Dahiliye Muayenesi', fiyat: 250, fiyatKurus: 25000, kategori: 'Muayene' },
    { kod: 'MUY003', ad: 'Kardiyoloji Muayenesi', fiyat: 320, fiyatKurus: 32000, kategori: 'Muayene' },
    { kod: 'LAB001', ad: 'Tam Kan Sayımı', fiyat: 120, fiyatKurus: 12000, kategori: 'Test' },
    { kod: 'LAB002', ad: 'Biyokimya Paneli', fiyat: 185, fiyatKurus: 18500, kategori: 'Test' },
    { kod: 'LAB003', ad: 'İdrar Analizi', fiyat: 75, fiyatKurus: 7500, kategori: 'Test' },
    { kod: 'LAB004', ad: 'HbA1c', fiyat: 140, fiyatKurus: 14000, kategori: 'Test' },
    { kod: 'RAD001', ad: 'Akciğer Grafisi', fiyat: 220, fiyatKurus: 22000, kategori: 'Test' },
    { kod: 'RAD002', ad: 'Toraks BT', fiyat: 650, fiyatKurus: 65000, kategori: 'Test' },
    { kod: 'RAD003', ad: 'Kalp MR', fiyat: 1200, fiyatKurus: 120000, kategori: 'Test' },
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

  private buildInitialInvoices(): Fatura[] {
    const f1 = this.recalculateTotals({
      id: '1',
      faturaNo: 'FTR-2026-001',
      hastaId: '1',
      hasta: { ad: 'Ahmet', soyad: 'Yılmaz', tcKimlik: '10000000146' },
      tarih: new Date(),
      durum: 'Bekliyor',
      items: [
        { id: '1', kod: 'MUY002', ad: 'Dahiliye Muayenesi', miktar: 1, birimFiyat: 250, toplam: 250, kategori: 'Muayene', referenceId: 'seed:muayene:1' },
        { id: '2', kod: 'LAB001', ad: 'Tam Kan Sayımı', miktar: 1, birimFiyat: 120, toplam: 120, kategori: 'Test', referenceId: 'seed:lab:1' },
      ],
      toplamTutar: 370,
      odenentTutar: 0,
      kalanTutar: 370,
      sigorta: { tip: 'SGK', orani: this.insuranceRules.SGK, tutari: 0 },
      odemeler: [],
    });

    const f2 = this.recalculateTotals({
      id: '2',
      faturaNo: 'FTR-2026-002',
      hastaId: '2',
      hasta: { ad: 'Fatma', soyad: 'Demir', tcKimlik: '20000000238' },
      tarih: new Date(),
      durum: 'Ödendi',
      items: [
        { id: '1', kod: 'MUY003', ad: 'Kardiyoloji Muayenesi', miktar: 1, birimFiyat: 320, toplam: 320, kategori: 'Muayene', referenceId: 'seed:muayene:2' },
      ],
      toplamTutar: 320,
      odenentTutar: 64,
      kalanTutar: 0,
      sigorta: { tip: 'Özel', orani: this.insuranceRules.Özel, tutari: 0 },
      odemeTipi: 'Kredi Kartı',
      odemeler: [
        { id: 'pay_seed_1', tutar: 64, tutarKurus: 6400, odemeTipi: 'Kredi Kartı', tarih: new Date(), kullanici: 'Mehmet Demir' },
      ],
    });

    return [f1, f2];
  }

  private hydrate(): void {
    this.faturalar = this.demoRepo.read<Fatura[]>(DEMO_INVOICES_KEY, () => this.buildInitialInvoices());
    this.processedRefs = this.demoRepo.read<string[]>(DEMO_BILLING_REFS_KEY, () => ['seed:muayene:1', 'seed:lab:1', 'seed:muayene:2']);
    this.sgkBildirimleri = this.demoRepo.read<SGKBildirim[]>(DEMO_SGK_KEY, () => []);
  }

  private persist(): void {
    this.demoRepo.write(DEMO_INVOICES_KEY, this.faturalar);
    this.demoRepo.write(DEMO_BILLING_REFS_KEY, this.processedRefs);
    this.demoRepo.write(DEMO_SGK_KEY, this.sgkBildirimleri);
  }

  private recalculateTotals(fatura: Fatura): Fatura {
    const totalKurus = fatura.items.reduce((sum, item) => {
      const unitK = tryToKurus(item.birimFiyat);
      const qty = Math.max(1, Math.round(item.miktar || 1));
      const lineK = Number.isFinite(unitK) ? unitK * qty : 0;
      item.toplam = lineK / 100;
      return sum + lineK;
    }, 0);

    const rate =
      fatura.sigorta.tip === 'Yok'
        ? 0
        : Math.min(100, Math.max(0, Math.round(fatura.sigorta.orani)));
    const insuranceKurus = Math.round((totalKurus * rate) / 100);
    const patientShareKurus = totalKurus - insuranceKurus;
    const paidKurus = Math.max(0, tryToKurus(fatura.odenentTutar || 0) || 0);
    const remainingKurus = fatura.durum === 'İptal' ? 0 : Math.max(0, patientShareKurus - paidKurus);

    fatura.toplamTutar = totalKurus / 100;
    fatura.sigorta.orani = rate;
    fatura.sigorta.tutari = insuranceKurus / 100;
    fatura.hastaPayi = patientShareKurus / 100;
    fatura.odenentTutar = paidKurus / 100;
    fatura.kalanTutar = remainingKurus / 100;

    if (fatura.durum !== 'İptal') {
      if (remainingKurus === 0 && patientShareKurus >= 0) {
        fatura.durum = paidKurus > 0 || patientShareKurus === 0 ? 'Ödendi' : 'Bekliyor';
      } else if (paidKurus > 0) {
        fatura.durum = 'Kısmen Ödendi';
      } else {
        fatura.durum = 'Bekliyor';
      }
    }
    return fatura;
  }

  getFaturalar(): Observable<Fatura[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiInvoiceDto[]>('/invoices').pipe(
        map((rows) => rows.map(mapApiInvoiceToFatura)),
        tap((mapped) => {
          this.faturalar = mapped;
        })
      );
    }
    return of([...this.faturalar]);
  }

  getBekleyenFaturalar(): Observable<Fatura[]> {
    if (this.appMode.isServerMode()) {
      return this.getFaturalar().pipe(
        map((list) => list.filter((f) => f.durum === 'Bekliyor' || f.durum === 'Kısmen Ödendi'))
      );
    }
    return of(this.faturalar.filter((f) => f.durum === 'Bekliyor' || f.durum === 'Kısmen Ödendi'));
  }

  getFaturaDetay(faturaId: string): Observable<Fatura | null> {
    if (this.appMode.isServerMode()) {
      return this.getFaturalar().pipe(map((list) => list.find((f) => f.id === faturaId) || null));
    }
    return of(this.faturalar.find((f) => f.id === faturaId) || null);
  }

  createFatura(
    hastaId: string,
    items: FaturaItem[],
    hastaMeta?: { ad?: string; soyad?: string; tcKimlik?: string; sigortaTip?: 'SGK' | 'Özel' | 'Yok'; sigortaOrani?: number }
  ): Observable<Fatura> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiInvoiceDto>('/invoices', {
          hastaId,
          sigortaTipi: hastaMeta?.sigortaTip || 'Yok',
          items: items.map((it) => ({
            kod: it.kod || 'HZM001',
            ad: it.ad,
            kategori: it.kategori || 'Diğer',
            miktar: Math.max(1, Math.round(it.miktar || 1)),
            birimFiyatKurus: tryToKurus(it.birimFiyat),
            referenceId: it.referenceId,
          })),
        })
        .pipe(
          map(mapApiInvoiceToFatura),
          tap((created) => {
            this.faturalar = [created, ...this.faturalar.filter((f) => f.id !== created.id)];
          })
        );
    }

    const patient = this.hastaService.getSnapshot().find((h) => h.id === hastaId);
    const patientInfo = patient
      ? { ad: patient.ad, soyad: patient.soyad, tcKimlik: patient.tcKimlik }
      : { ad: hastaMeta?.ad || 'Hasta', soyad: hastaMeta?.soyad || '', tcKimlik: hastaMeta?.tcKimlik || '00000000000' };

    const sigortaTip: 'SGK' | 'Özel' | 'Yok' = hastaMeta?.sigortaTip || patient?.sigorta?.tip || 'Yok';
    const sigortaOrani =
      hastaMeta?.sigortaOrani !== undefined ? hastaMeta.sigortaOrani : this.insuranceRules[sigortaTip];

    const yeniFatura = this.recalculateTotals({
      id: generateSecureId('inv'),
      faturaNo: this.generateFaturaNo(),
      hastaId,
      hasta: patientInfo,
      tarih: new Date(),
      durum: 'Bekliyor',
      items: items.map((it) => ({ ...it })),
      toplamTutar: 0,
      odenentTutar: 0,
      kalanTutar: 0,
      sigorta: { tip: sigortaTip, orani: sigortaOrani, tutari: 0 },
      odemeler: [],
    });

    this.faturalar.unshift(yeniFatura);
    this.persist();
    return of(yeniFatura);
  }

  /**
   * Kuruş-exact payment processing. Rejects negative, zero, NaN, overpayment, and cancelled invoices.
   */
  odemeAl(faturaId: string, tutar: number, odemeTipi: string, not?: string): Observable<boolean> {
    if (typeof tutar !== 'number' || !Number.isFinite(tutar) || tutar <= 0) {
      return of(false);
    }
    const amountKurus = tryToKurus(tutar);
    const normalizedMethod: OdemeKaydi['odemeTipi'] =
      odemeTipi === 'Kart' || odemeTipi === 'Kredi Kartı'
        ? 'Kredi Kartı'
        : odemeTipi === 'Banka Transferi' || odemeTipi === 'Havale'
          ? 'Banka Transferi'
          : odemeTipi === 'Sigorta'
            ? 'Sigorta'
            : 'Nakit';

    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ paymentId: string }>(`/invoices/${encodeURIComponent(faturaId)}/payments`, {
          amountKurus,
          yontem: normalizedMethod,
          not,
        })
        .pipe(map(() => true));
    }

    const fatura = this.faturalar.find((f) => f.id === faturaId);
    if (!fatura) return of(false);
    if (fatura.durum === 'İptal' || fatura.durum === 'Ödendi') return of(false);

    const remainingKurus = tryToKurus(fatura.kalanTutar);
    if (!Number.isInteger(amountKurus) || amountKurus <= 0 || amountKurus > remainingKurus) {
      return of(false);
    }

    const newPaidKurus = tryToKurus(fatura.odenentTutar) + amountKurus;
    fatura.odenentTutar = newPaidKurus / 100;
    fatura.odemeTipi = normalizedMethod;
    fatura.odemeler = fatura.odemeler ?? [];
    fatura.odemeler.unshift({
      id: generateSecureId('pay'),
      tutar: amountKurus / 100,
      tutarKurus: amountKurus,
      odemeTipi: normalizedMethod,
      tarih: new Date(),
      kullanici: this.authService.getCurrentUser()?.name || 'Sistem',
      not,
    });

    this.recalculateTotals(fatura);
    this.persist();
    return of(true);
  }

  faturaIptal(faturaId: string): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ ok: boolean }>(`/invoices/${encodeURIComponent(faturaId)}/cancel`, {})
        .pipe(map(() => true));
    }

    const fatura = this.faturalar.find((f) => f.id === faturaId);
    if (!fatura || fatura.odenentTutar > 0) return of(false);
    fatura.durum = 'İptal';
    fatura.kalanTutar = 0;
    this.persist();
    return of(true);
  }

  sgkBildirimi(faturaId: string): Observable<SGKBildirim> {
    const fatura = this.faturalar.find((f) => f.id === faturaId);
    if (!fatura) {
      throw new Error('Fatura bulunamadı');
    }
    const yeniBildirim: SGKBildirim = {
      id: generateSecureId('sgk'),
      faturaId,
      bildirimTarihi: new Date(),
      durum: 'Bekliyor',
      tutari: fatura.sigorta.tutari,
      aciklama: `${fatura.faturaNo} numaralı fatura (Sentetik demo bildirim — gerçek SGK/MEDULA değildir)`,
    };
    this.sgkBildirimleri.unshift(yeniBildirim);
    this.persist();
    return of(yeniBildirim);
  }

  getSGKBildirimleri(): Observable<SGKBildirim[]> {
    return of([...this.sgkBildirimleri]);
  }

  getHizmetKatalogu(): Observable<ServiceCatalogEntry[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<Array<{ kod: string; ad: string; kategori: FaturaItem['kategori']; birimFiyatKurus: number; birimFiyat: number }>>(
          '/service-catalog'
        )
        .pipe(
          map((rows) =>
            rows.map((r) => ({
              kod: r.kod,
              ad: r.ad,
              kategori: r.kategori,
              fiyat: r.birimFiyat,
              fiyatKurus: r.birimFiyatKurus,
            }))
          )
        );
    }
    return of([...this.hizmetKatalogu]);
  }

  getMaliRapor(): Observable<MaliRapor> {
    const compute = (list: Fatura[]): MaliRapor => {
      const bugun = new Date();
      const gunlukFaturalar = list.filter((f) => f.durum !== 'İptal');
      const sumKurus = (items: Fatura[], pick: (f: Fatura) => number) =>
        items.reduce((acc, f) => acc + tryToKurus(pick(f)), 0) / 100;

      return {
        tarih: bugun,
        gunlukGelir: sumKurus(gunlukFaturalar, (f) => f.odenentTutar),
        sgkGelir: sumKurus(
          gunlukFaturalar.filter((f) => f.sigorta.tip === 'SGK'),
          (f) => f.sigorta.tutari
        ),
        ozelSigortaGelir: sumKurus(
          gunlukFaturalar.filter((f) => f.sigorta.tip === 'Özel'),
          (f) => f.sigorta.tutari
        ),
        nakitGelir: sumKurus(
          gunlukFaturalar.filter((f) => f.odemeTipi === 'Nakit'),
          (f) => f.odenentTutar
        ),
        toplamFatura: gunlukFaturalar.length,
        odenenFatura: gunlukFaturalar.filter((f) => f.durum === 'Ödendi').length,
        bekleyenFatura: gunlukFaturalar.filter((f) => f.durum === 'Bekliyor' || f.durum === 'Kısmen Ödendi').length,
      };
    };

    if (this.appMode.isServerMode()) {
      return this.getFaturalar().pipe(map(compute));
    }
    return of(compute(this.faturalar));
  }

  /**
   * Persistent idempotent billing action (uses persisted referenceId list instead of volatile in-memory Set).
   */
  addBillableAction(action: {
    referenceId?: string;
    hastaId: string;
    hastaAdi?: string;
    hastaTcKimlik?: string;
    hizmetAdi: string;
    kategori: FaturaItem['kategori'];
    tutar?: number;
  }): Fatura | null {
    const refKey = (action.referenceId || `${action.hastaId}:${action.kategori}:${action.hizmetAdi}`).trim();
    if (this.processedRefs.includes(refKey)) {
      return null;
    }

    const catalogMatch = this.hizmetKatalogu.find(
      (c) => c.ad.toLowerCase() === action.hizmetAdi.toLowerCase()
    );
    const unitPrice = action.tutar !== undefined && Number.isFinite(action.tutar) ? action.tutar : catalogMatch?.fiyat ?? 150;
    const unitKurus = tryToKurus(unitPrice);
    if (!Number.isInteger(unitKurus) || unitKurus < 0) {
      return null;
    }

    this.processedRefs.push(refKey);

    const newItem: FaturaItem = {
      id: generateSecureId('fit'),
      kod: catalogMatch?.kod || refKey.toUpperCase().slice(0, 12),
      ad: action.hizmetAdi,
      kategori: action.kategori,
      miktar: 1,
      birimFiyat: unitKurus / 100,
      toplam: unitKurus / 100,
      referenceId: refKey,
    };

    const existingPending = this.faturalar.find(
      (f) => f.hastaId === action.hastaId && f.durum === 'Bekliyor'
    );

    if (existingPending) {
      existingPending.items.push(newItem);
      this.recalculateTotals(existingPending);
      this.persist();
      this.billableActionsSubject.next([...this.billableActionsSubject.value, action]);
      return existingPending;
    }

    const parts = (action.hastaAdi || '').trim().split(/\s+/);
    let created: Fatura | null = null;
    this.createFatura(action.hastaId, [newItem], {
      ad: parts[0] || undefined,
      soyad: parts.slice(1).join(' ') || undefined,
      tcKimlik: action.hastaTcKimlik,
    }).subscribe((f) => (created = f));

    this.persist();
    this.billableActionsSubject.next([...this.billableActionsSubject.value, action]);
    return created;
  }

  private generateFaturaNo(): string {
    const year = new Date().getFullYear();
    const seq = this.faturalar.length + 1;
    const suffix = generateSecureId('n').slice(-4).toUpperCase();
    return `FTR-${year}-${String(seq).padStart(3, '0')}-${suffix}`;
  }
}
