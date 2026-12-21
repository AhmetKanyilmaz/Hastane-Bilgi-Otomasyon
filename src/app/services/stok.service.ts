import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import {
  ApiStockItemDto,
  ApiStockMovementDto,
  ApiStockRequestDto,
  ApiSupplierDto,
  mapApiStockItemToStokKalemi,
  mapApiStockMovementToStokHareketi,
  mapApiStockRequestToTalepFormu,
  mapApiSupplierToTedarikci,
} from '../core/api/hbys-dto.mapper';
import { AuthService } from './auth.service';
import { generateSecureId, toIstanbulIsoDate, tryToKurus } from '../core/utils/format-tr.util';

export interface StokKalemi {
  id: string;
  kod: string;
  ad: string;
  kategori: string;
  marka: string;
  model: string;
  birim: string;
  stokMiktari: number;
  minStokSeviyesi: number;
  maxStokSeviyesi: number;
  birimFiyat: number;
  toplamDeger: number;
  sonKullanmaTarihi?: Date;
  tedarikci: string;
  rafNo: string;
  aciklama: string;
  durum: 'Aktif' | 'Pasif' | 'Kritik';
  kayitTarihi: Date;
}

export interface StokHareketi {
  id: string;
  stokKalemiId: string;
  stokKalemiAdi: string;
  hareketTipi: 'Giriş' | 'Çıkış' | 'Transfer' | 'Sayım';
  miktar: number;
  oncekiMiktar: number;
  yeniMiktar: number;
  birimFiyat: number;
  toplamTutar: number;
  tarih: Date;
  kullanici: string;
  aciklama: string;
  belgeNo?: string;
  idempotencyKey?: string;
}

export interface Tedarikci {
  id: string;
  kod: string;
  unvan: string;
  yetkiliKisi: string;
  telefon: string;
  email: string;
  adres: string;
  vergiNo: string;
  durum: 'Aktif' | 'Pasif';
}

export interface TalepKalemi {
  stokKalemiId: string;
  stokKalemiAdi: string;
  talipMiktari: number;
  birim: string;
  aciklama: string;
}

export interface TalepFormu {
  id: string;
  departman: string;
  talepEden: string;
  talepTarihi: Date;
  aciklama: string;
  durum: 'Bekliyor' | 'Onaylandı' | 'Reddedildi' | 'Tamamlandı';
  onaylayanKisi?: string;
  onayTarihi?: Date;
  kalemleri: TalepKalemi[];
}

const DEMO_STOCK_ITEMS_KEY = 'stock_items';
const DEMO_STOCK_MOVEMENTS_KEY = 'stock_movements';
const DEMO_SUPPLIERS_KEY = 'stock_suppliers';
const DEMO_REQUESTS_KEY = 'stock_requests';

@Injectable({
  providedIn: 'root',
})
export class StokService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly authService = inject(AuthService);

  private stokKalemleri: StokKalemi[] = [];
  private stokHareketleri: StokHareketi[] = [];
  private tedarikciler: Tedarikci[] = [];
  private talepFormlari: TalepFormu[] = [];

  private readonly stokSubject = new BehaviorSubject<StokKalemi[]>([]);
  public readonly stokKalemleri$ = this.stokSubject.asObservable();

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

  private buildInitialSuppliers(): Tedarikci[] {
    return [
      {
        id: '1',
        kod: 'TED001',
        unvan: 'Medikal Tedarik A.Ş.',
        yetkiliKisi: 'Ahmet Kaya',
        telefon: '0212 555 1111',
        email: 'info@medikaltedarik.test',
        adres: 'İstanbul',
        vergiNo: '1234567890',
        durum: 'Aktif',
      },
      {
        id: '2',
        kod: 'TED002',
        unvan: 'Sağlık Malzeme Ltd.',
        yetkiliKisi: 'Mehmet Yılmaz',
        telefon: '0312 555 2222',
        email: 'info@saglikmalzeme.test',
        adres: 'Ankara',
        vergiNo: '0987654321',
        durum: 'Aktif',
      },
    ];
  }

  private buildInitialItems(): StokKalemi[] {
    return [
      {
        id: '1',
        kod: 'ILC001',
        ad: 'Paracetamol 500mg',
        kategori: 'İlaç',
        marka: 'Atabay',
        model: '500mg',
        birim: 'Kutu',
        stokMiktari: 50,
        minStokSeviyesi: 20,
        maxStokSeviyesi: 100,
        birimFiyat: 12.5,
        toplamDeger: 625,
        sonKullanmaTarihi: new Date('2027-12-31'),
        tedarikci: 'Medikal Tedarik A.Ş.',
        rafNo: 'A1-01',
        aciklama: 'Ağrı kesici',
        durum: 'Aktif',
        kayitTarihi: new Date('2025-01-01'),
      },
      {
        id: '2',
        kod: 'TMM001',
        ad: 'Steril Eldiven',
        kategori: 'Tıbbi Malzeme',
        marka: 'Ansell',
        model: 'Latex',
        birim: 'Kutu',
        stokMiktari: 15,
        minStokSeviyesi: 25,
        maxStokSeviyesi: 100,
        birimFiyat: 45,
        toplamDeger: 675,
        tedarikci: 'Sağlık Malzeme Ltd.',
        rafNo: 'B2-03',
        aciklama: 'Muayene eldiveni',
        durum: 'Kritik',
        kayitTarihi: new Date('2025-01-15'),
      },
      {
        id: '3',
        kod: 'LAB001',
        ad: 'Test Tüpü',
        kategori: 'Laboratuvar',
        marka: 'BD',
        model: '5ml',
        birim: 'Paket',
        stokMiktari: 200,
        minStokSeviyesi: 50,
        maxStokSeviyesi: 300,
        birimFiyat: 2.5,
        toplamDeger: 500,
        tedarikci: 'Medikal Tedarik A.Ş.',
        rafNo: 'C1-15',
        aciklama: 'Kan test tüpü',
        durum: 'Aktif',
        kayitTarihi: new Date('2025-02-01'),
      },
    ];
  }

  private buildInitialMovements(): StokHareketi[] {
    return [
      {
        id: '1',
        stokKalemiId: '1',
        stokKalemiAdi: 'Paracetamol 500mg',
        hareketTipi: 'Giriş',
        miktar: 100,
        oncekiMiktar: 0,
        yeniMiktar: 100,
        birimFiyat: 12.5,
        toplamTutar: 1250,
        tarih: new Date('2025-07-01'),
        kullanici: 'Burak Koç',
        aciklama: 'İlk stok girişi',
        belgeNo: 'FIS001',
      },
      {
        id: '2',
        stokKalemiId: '1',
        stokKalemiAdi: 'Paracetamol 500mg',
        hareketTipi: 'Çıkış',
        miktar: 50,
        oncekiMiktar: 100,
        yeniMiktar: 50,
        birimFiyat: 12.5,
        toplamTutar: 625,
        tarih: new Date('2025-07-15'),
        kullanici: 'Ecz. Murat Aydın',
        aciklama: 'Poliklinik çıkışı',
        belgeNo: 'CIK001',
      },
    ];
  }

  private buildInitialRequests(): TalepFormu[] {
    return [
      {
        id: '1',
        departman: 'Poliklinik',
        talepEden: 'Dr. Ahmet Yılmaz',
        talepTarihi: new Date('2025-07-16'),
        aciklama: 'Acil malzeme talebi',
        durum: 'Bekliyor',
        kalemleri: [
          { stokKalemiId: '2', stokKalemiAdi: 'Steril Eldiven', talipMiktari: 10, birim: 'Kutu', aciklama: 'Muayene için' },
        ],
      },
    ];
  }

  private hydrate(): void {
    this.tedarikciler = this.demoRepo.read<Tedarikci[]>(DEMO_SUPPLIERS_KEY, () => this.buildInitialSuppliers());
    this.stokKalemleri = this.demoRepo.read<StokKalemi[]>(DEMO_STOCK_ITEMS_KEY, () => this.buildInitialItems());
    this.stokHareketleri = this.demoRepo.read<StokHareketi[]>(DEMO_STOCK_MOVEMENTS_KEY, () => this.buildInitialMovements());
    this.talepFormlari = this.demoRepo.read<TalepFormu[]>(DEMO_REQUESTS_KEY, () => this.buildInitialRequests());
    this.stokSubject.next([...this.stokKalemleri]);
  }

  private persist(): void {
    this.demoRepo.write(DEMO_SUPPLIERS_KEY, this.tedarikciler);
    this.demoRepo.write(DEMO_STOCK_ITEMS_KEY, this.stokKalemleri);
    this.demoRepo.write(DEMO_STOCK_MOVEMENTS_KEY, this.stokHareketleri);
    this.demoRepo.write(DEMO_REQUESTS_KEY, this.talepFormlari);
    this.stokSubject.next([...this.stokKalemleri]);
  }

  getTedarikciler(): Observable<Tedarikci[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiSupplierDto[]>('/stock/suppliers').pipe(
        map((rows) => rows.map(mapApiSupplierToTedarikci)),
        tap((mapped) => {
          this.tedarikciler = mapped;
        })
      );
    }
    return of([...this.tedarikciler]);
  }

  getStokKalemleri(): Observable<StokKalemi[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiStockItemDto[]>('/stock/items').pipe(
        map((rows) => rows.map(mapApiStockItemToStokKalemi)),
        tap((mapped) => {
          this.stokKalemleri = mapped;
          this.stokSubject.next([...mapped]);
        })
      );
    }
    return of([...this.stokKalemleri]);
  }

  getStokHareketleri(): Observable<StokHareketi[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiStockMovementDto[]>('/stock/movements').pipe(
        map((rows) => rows.map(mapApiStockMovementToStokHareketi)),
        tap((mapped) => {
          this.stokHareketleri = mapped;
        })
      );
    }
    return of([...this.stokHareketleri]);
  }

  getTalepFormlari(): Observable<TalepFormu[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiStockRequestDto[]>('/stock/requests').pipe(
        map((rows) => rows.map(mapApiStockRequestToTalepFormu)),
        tap((mapped) => {
          this.talepFormlari = mapped;
        })
      );
    }
    return of([...this.talepFormlari]);
  }

  stokEkle(input: Partial<StokKalemi>): Observable<StokKalemi> {
    const kod = (input.kod || '').trim().toUpperCase();
    const ad = (input.ad || '').trim();
    const miktar = Math.round(Number(input.stokMiktari ?? 0));
    const minSeviye = Math.max(0, Math.round(Number(input.minStokSeviyesi ?? 0)));
    const maxSeviye = Math.max(minSeviye, Math.round(Number(input.maxStokSeviyesi ?? 100)));
    const birimFiyatKurus = tryToKurus(Number(input.birimFiyat ?? 0));

    if (!kod || !ad || miktar < 0 || !Number.isFinite(birimFiyatKurus) || birimFiyatKurus < 0) {
      return throwError(() => new Error('Geçerli stok kodu, ürün adı ve negatif olmayan miktar/fiyat zorunludur.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiStockItemDto>('/stock/items', {
          kod,
          ad,
          kategori: input.kategori || 'Genel',
          marka: input.marka || '',
          model: input.model || '',
          birim: input.birim || 'Adet',
          stokMiktari: miktar,
          minStokSeviyesi: minSeviye,
          maxStokSeviyesi: maxSeviye,
          birimFiyatKurus,
          sonKullanmaTarihi: input.sonKullanmaTarihi ? toIstanbulIsoDate(input.sonKullanmaTarihi) : undefined,
          tedarikci: input.tedarikci || '',
          rafNo: input.rafNo || '',
          aciklama: input.aciklama || '',
        })
        .pipe(
          map(mapApiStockItemToStokKalemi),
          tap((created) => {
            this.stokKalemleri = [created, ...this.stokKalemleri.filter((s) => s.id !== created.id)];
            this.stokSubject.next([...this.stokKalemleri]);
          })
        );
    }

    if (this.stokKalemleri.some((s) => s.kod.toUpperCase() === kod)) {
      return throwError(() => new Error('Bu stok kodu zaten kayıtlı.'));
    }

    const created: StokKalemi = {
      id: generateSecureId('stk'),
      kod,
      ad,
      kategori: input.kategori || 'Genel',
      marka: input.marka || '',
      model: input.model || '',
      birim: input.birim || 'Adet',
      stokMiktari: miktar,
      minStokSeviyesi: minSeviye,
      maxStokSeviyesi: maxSeviye,
      birimFiyat: birimFiyatKurus / 100,
      toplamDeger: (miktar * birimFiyatKurus) / 100,
      sonKullanmaTarihi: input.sonKullanmaTarihi ? new Date(input.sonKullanmaTarihi) : undefined,
      tedarikci: input.tedarikci || '',
      rafNo: input.rafNo || '',
      aciklama: input.aciklama || '',
      durum: miktar <= minSeviye ? 'Kritik' : 'Aktif',
      kayitTarihi: new Date(),
    };

    this.stokKalemleri.unshift(created);
    this.persist();
    return of(created);
  }

  stokGuncelle(id: string, patch: Partial<StokKalemi>): Observable<StokKalemi> {
    if (this.appMode.isServerMode()) {
      const payload: Record<string, unknown> = { ...patch };
      if (patch.birimFiyat !== undefined) {
        payload['birimFiyatKurus'] = tryToKurus(Number(patch.birimFiyat));
      }
      return this.api.patch<ApiStockItemDto>(`/stock/items/${encodeURIComponent(id)}`, payload).pipe(
        map(mapApiStockItemToStokKalemi),
        tap((updated) => {
          const idx = this.stokKalemleri.findIndex((s) => s.id === id);
          if (idx >= 0) this.stokKalemleri[idx] = updated;
          else this.stokKalemleri.unshift(updated);
          this.stokSubject.next([...this.stokKalemleri]);
        })
      );
    }

    const idx = this.stokKalemleri.findIndex((s) => s.id === id);
    if (idx === -1) {
      return throwError(() => new Error('Stok kalemi bulunamadı.'));
    }
    const existing = this.stokKalemleri[idx];
    const nextMiktar = patch.stokMiktari !== undefined ? Math.round(Number(patch.stokMiktari)) : existing.stokMiktari;
    if (nextMiktar < 0) {
      return throwError(() => new Error('Stok miktarı negatif olamaz.'));
    }
    const nextMin = patch.minStokSeviyesi !== undefined ? Math.max(0, Math.round(Number(patch.minStokSeviyesi))) : existing.minStokSeviyesi;
    const nextPriceKurus =
      patch.birimFiyat !== undefined ? tryToKurus(Number(patch.birimFiyat)) : tryToKurus(existing.birimFiyat);
    if (!Number.isFinite(nextPriceKurus) || nextPriceKurus < 0) {
      return throwError(() => new Error('Birim fiyat negatif olamaz.'));
    }

    const updated: StokKalemi = {
      ...existing,
      ...patch,
      id: existing.id,
      stokMiktari: nextMiktar,
      minStokSeviyesi: nextMin,
      birimFiyat: nextPriceKurus / 100,
      toplamDeger: (nextMiktar * nextPriceKurus) / 100,
      durum: nextMiktar <= nextMin ? 'Kritik' : patch.durum === 'Pasif' ? 'Pasif' : 'Aktif',
    };

    this.stokKalemleri[idx] = updated;
    this.persist();
    return of(updated);
  }

  stokHareketiEkle(input: {
    stokKalemiId: string;
    hareketTipi: StokHareketi['hareketTipi'];
    miktar: number;
    aciklama?: string;
    belgeNo?: string;
    idempotencyKey?: string;
  }): Observable<StokHareketi> {
    const miktar = Math.round(Number(input.miktar));
    if (!Number.isInteger(miktar) || miktar <= 0) {
      return throwError(() => new Error('Hareket miktarı pozitif tam sayı olmalıdır.'));
    }

    if (this.appMode.isServerMode()) {
      const headers = input.idempotencyKey ? { 'X-Idempotency-Key': input.idempotencyKey } : undefined;
      return this.api
        .post<ApiStockMovementDto>(
          '/stock/movements',
          {
            stokKalemiId: input.stokKalemiId,
            hareketTipi: input.hareketTipi,
            miktar,
            aciklama: input.aciklama || '',
            belgeNo: input.belgeNo,
          },
          headers
        )
        .pipe(
          map(mapApiStockMovementToStokHareketi),
          tap((mov) => {
            this.stokHareketleri.unshift(mov);
            const item = this.stokKalemleri.find((s) => s.id === input.stokKalemiId);
            if (item) {
              item.stokMiktari = mov.yeniMiktar;
              item.toplamDeger = (mov.yeniMiktar * tryToKurus(item.birimFiyat)) / 100;
              item.durum = mov.yeniMiktar <= item.minStokSeviyesi ? 'Kritik' : 'Aktif';
              this.stokSubject.next([...this.stokKalemleri]);
            }
          })
        );
    }

    if (input.idempotencyKey && this.stokHareketleri.some((m) => m.idempotencyKey === input.idempotencyKey)) {
      return throwError(() => new Error('Bu stok hareketi daha önce işlenmiştir (mükerrer gönderim engellendi).'));
    }

    const item = this.stokKalemleri.find((s) => s.id === input.stokKalemiId);
    if (!item) {
      return throwError(() => new Error('Stok kalemi bulunamadı.'));
    }

    const onceki = item.stokMiktari;
    let yeni = onceki;
    if (input.hareketTipi === 'Giriş') yeni = onceki + miktar;
    else if (input.hareketTipi === 'Çıkış' || input.hareketTipi === 'Transfer') yeni = onceki - miktar;
    else if (input.hareketTipi === 'Sayım') yeni = miktar;

    if (yeni < 0) {
      return throwError(() => new Error('Yetersiz stok: negatif stok oluşamaz.'));
    }

    const birimKurus = tryToKurus(item.birimFiyat);
    item.stokMiktari = yeni;
    item.toplamDeger = (yeni * birimKurus) / 100;
    item.durum = yeni <= item.minStokSeviyesi ? 'Kritik' : 'Aktif';

    const hareket: StokHareketi = {
      id: generateSecureId('stkm'),
      stokKalemiId: item.id,
      stokKalemiAdi: item.ad,
      hareketTipi: input.hareketTipi,
      miktar,
      oncekiMiktar: onceki,
      yeniMiktar: yeni,
      birimFiyat: item.birimFiyat,
      toplamTutar: (miktar * birimKurus) / 100,
      tarih: new Date(),
      kullanici: this.authService.getCurrentUser()?.name || 'Sistem',
      aciklama: input.aciklama || '',
      belgeNo: input.belgeNo,
      idempotencyKey: input.idempotencyKey,
    };

    this.stokHareketleri.unshift(hareket);
    this.persist();
    return of(hareket);
  }

  tedarikciEkle(input: Partial<Tedarikci>): Observable<Tedarikci> {
    const kod = (input.kod || '').trim().toUpperCase();
    const unvan = (input.unvan || '').trim();
    if (!kod || !unvan) {
      return throwError(() => new Error('Tedarikçi kodu ve ünvanı zorunludur.'));
    }
    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiSupplierDto>('/stock/suppliers', {
          kod,
          unvan,
          yetkiliKisi: input.yetkiliKisi || '',
          telefon: input.telefon || '',
          email: input.email || '',
          adres: input.adres || '',
          vergiNo: input.vergiNo || '',
        })
        .pipe(
          map(mapApiSupplierToTedarikci),
          tap((created) => {
            this.tedarikciler.unshift(created);
          })
        );
    }
    if (this.tedarikciler.some((t) => t.kod.toUpperCase() === kod)) {
      return throwError(() => new Error('Bu tedarikçi kodu zaten kayıtlı.'));
    }
    const created: Tedarikci = {
      id: generateSecureId('sup'),
      kod,
      unvan,
      yetkiliKisi: input.yetkiliKisi || '',
      telefon: input.telefon || '',
      email: input.email || '',
      adres: input.adres || '',
      vergiNo: input.vergiNo || '',
      durum: 'Aktif',
    };
    this.tedarikciler.unshift(created);
    this.persist();
    return of(created);
  }

  talepOlustur(input: { departman: string; aciklama: string; kalemleri: TalepKalemi[] }): Observable<TalepFormu> {
    if (!input.departman.trim() || !input.kalemleri.length) {
      return throwError(() => new Error('Departman ve en az bir talep kalemi zorunludur.'));
    }
    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiStockRequestDto>('/stock/requests', {
          departman: input.departman.trim(),
          aciklama: input.aciklama || '',
          kalemleri: input.kalemleri,
        })
        .pipe(
          map(mapApiStockRequestToTalepFormu),
          tap((created) => {
            this.talepFormlari.unshift(created);
          })
        );
    }
    const created: TalepFormu = {
      id: generateSecureId('req'),
      departman: input.departman.trim(),
      talepEden: this.authService.getCurrentUser()?.name || 'Sistem',
      talepTarihi: new Date(),
      aciklama: input.aciklama || '',
      durum: 'Bekliyor',
      kalemleri: input.kalemleri,
    };
    this.talepFormlari.unshift(created);
    this.persist();
    return of(created);
  }

  talepDurumGuncelle(id: string, durum: TalepFormu['durum']): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .patch<ApiStockRequestDto>(`/stock/requests/${encodeURIComponent(id)}`, { durum })
        .pipe(
          tap((dto) => {
            const mapped = mapApiStockRequestToTalepFormu(dto);
            const idx = this.talepFormlari.findIndex((t) => t.id === id);
            if (idx >= 0) this.talepFormlari[idx] = mapped;
          }),
          map(() => true)
        );
    }
    const req = this.talepFormlari.find((t) => t.id === id);
    if (!req) return of(false);
    req.durum = durum;
    req.onaylayanKisi = this.authService.getCurrentUser()?.name || 'Sistem';
    req.onayTarihi = new Date();
    this.persist();
    return of(true);
  }
}
