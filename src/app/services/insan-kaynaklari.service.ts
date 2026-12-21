import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { DemoRepositoryService } from '../core/data/demo-repository.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import {
  ApiEmployeeDto,
  ApiLeaveDto,
  ApiShiftDto,
  mapApiEmployeeToPersonel,
  mapApiLeaveToIzinTalebi,
  mapApiShiftToVardiyaPlani,
} from '../core/api/hbys-dto.mapper';
import { generateSecureId, timeToMinutes, toIstanbulIsoDate, tryToKurus } from '../core/utils/format-tr.util';

export interface Personel {
  id: string;
  tcKimlik?: string;
  ad: string;
  soyad: string;
  telefon: string;
  email: string;
  dogumTarihi: Date;
  cinsiyet: string;
  adres: string;
  pozisyon: string;
  departman: string;
  maas: number;
  iseBaslamaTarihi: Date;
  durum: 'Aktif' | 'İzinli' | 'Pasif';
  sicilNo: string;
  unvan: string;
  deneyimYili: number;
}

export interface IzinTalebi {
  id: string;
  personelId: string;
  personelAdi: string;
  izinTipi: string;
  baslangicTarihi: Date;
  bitisTarihi: Date;
  gun: number;
  aciklama: string;
  durum: 'Bekliyor' | 'Onaylandı' | 'Reddedildi';
  talepTarihi: Date;
}

export interface VardiyaPlani {
  id: string;
  personelId: string;
  personelAdi: string;
  tarih: Date;
  vardiya: 'Gündüz' | 'Gece' | 'Nöbet';
  baslangicSaati: string;
  bitisSaati: string;
}

const DEMO_EMP_KEY = 'hr_employees';
const DEMO_LEAVES_KEY = 'hr_leaves';
const DEMO_SHIFTS_KEY = 'hr_shifts';

@Injectable({
  providedIn: 'root',
})
export class InsanKaynaklariService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);

  private personeller: Personel[] = [];
  private izinTalepleri: IzinTalebi[] = [];
  private vardiyaPlanlari: VardiyaPlani[] = [];

  private readonly personelSubject = new BehaviorSubject<Personel[]>([]);
  public readonly personeller$ = this.personelSubject.asObservable();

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

  private buildInitialEmployees(): Personel[] {
    return [
      {
        id: '1',
        ad: 'Dr. Ahmet',
        soyad: 'Yılmaz',
        telefon: '0532 100 0001',
        email: 'dr.ahmet@hastane.com',
        dogumTarihi: new Date('1980-05-15'),
        cinsiyet: 'Erkek',
        adres: 'İstanbul',
        pozisyon: 'Doktor',
        departman: 'Poliklinik',
        maas: 85000,
        iseBaslamaTarihi: new Date('2020-01-15'),
        durum: 'Aktif',
        sicilNo: 'HB001',
        unvan: 'Uzman Doktor',
        deneyimYili: 14,
      },
      {
        id: '2',
        ad: 'Zeynep',
        soyad: 'Arslan',
        telefon: '0532 100 0005',
        email: 'zeynep.arslan@hastane.com',
        dogumTarihi: new Date('1985-08-20'),
        cinsiyet: 'Kadın',
        adres: 'Ankara',
        pozisyon: 'Hemşire',
        departman: 'Poliklinik',
        maas: 42000,
        iseBaslamaTarihi: new Date('2019-03-10'),
        durum: 'Aktif',
        sicilNo: 'HB002',
        unvan: 'Başhemşire',
        deneyimYili: 10,
      },
      {
        id: '3',
        ad: 'Ayşe',
        soyad: 'Kaya',
        telefon: '0532 100 0002',
        email: 'ayse.kaya@hastane.com',
        dogumTarihi: new Date('1990-12-05'),
        cinsiyet: 'Kadın',
        adres: 'İzmir',
        pozisyon: 'Teknisyen',
        departman: 'Laboratuvar',
        maas: 36000,
        iseBaslamaTarihi: new Date('2021-06-01'),
        durum: 'Aktif',
        sicilNo: 'HB003',
        unvan: 'Kıdemli Laborant',
        deneyimYili: 6,
      },
    ];
  }

  private buildInitialLeaves(): IzinTalebi[] {
    return [
      {
        id: '1',
        personelId: '1',
        personelAdi: 'Dr. Ahmet Yılmaz',
        izinTipi: 'Yıllık İzin',
        baslangicTarihi: new Date('2026-08-01'),
        bitisTarihi: new Date('2026-08-10'),
        gun: 10,
        aciklama: 'Sentetik demo izni',
        durum: 'Bekliyor',
        talepTarihi: new Date(),
      },
      {
        id: '2',
        personelId: '2',
        personelAdi: 'Zeynep Arslan',
        izinTipi: 'Mazeret İzni',
        baslangicTarihi: new Date('2026-07-20'),
        bitisTarihi: new Date('2026-07-22'),
        gun: 3,
        aciklama: 'Sentetik demo izni',
        durum: 'Onaylandı',
        talepTarihi: new Date(),
      },
    ];
  }

  private buildInitialShifts(): VardiyaPlani[] {
    return [
      {
        id: '1',
        personelId: '1',
        personelAdi: 'Dr. Ahmet Yılmaz',
        tarih: new Date(),
        vardiya: 'Gündüz',
        baslangicSaati: '08:00',
        bitisSaati: '16:00',
      },
      {
        id: '2',
        personelId: '2',
        personelAdi: 'Zeynep Arslan',
        tarih: new Date(),
        vardiya: 'Gece',
        baslangicSaati: '20:00',
        bitisSaati: '08:00',
      },
    ];
  }

  private hydrate(): void {
    this.personeller = this.demoRepo.read<Personel[]>(DEMO_EMP_KEY, () => this.buildInitialEmployees());
    this.izinTalepleri = this.demoRepo.read<IzinTalebi[]>(DEMO_LEAVES_KEY, () => this.buildInitialLeaves());
    this.vardiyaPlanlari = this.demoRepo.read<VardiyaPlani[]>(DEMO_SHIFTS_KEY, () => this.buildInitialShifts());
    this.personelSubject.next([...this.personeller]);
  }

  private persist(): void {
    this.demoRepo.write(DEMO_EMP_KEY, this.personeller);
    this.demoRepo.write(DEMO_LEAVES_KEY, this.izinTalepleri);
    this.demoRepo.write(DEMO_SHIFTS_KEY, this.vardiyaPlanlari);
    this.personelSubject.next([...this.personeller]);
  }

  getPersoneller(): Observable<Personel[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiEmployeeDto[]>('/hr/employees').pipe(
        map((rows) => rows.map(mapApiEmployeeToPersonel)),
        tap((mapped) => {
          this.personeller = mapped;
          this.personelSubject.next([...mapped]);
        })
      );
    }
    return of([...this.personeller]);
  }

  getIzinTalepleri(): Observable<IzinTalebi[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiLeaveDto[]>('/hr/leaves').pipe(
        map((rows) => rows.map(mapApiLeaveToIzinTalebi)),
        tap((mapped) => {
          this.izinTalepleri = mapped;
        })
      );
    }
    return of([...this.izinTalepleri]);
  }

  getVardiyaPlanlari(): Observable<VardiyaPlani[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiShiftDto[]>('/hr/shifts').pipe(
        map((rows) => rows.map(mapApiShiftToVardiyaPlani)),
        tap((mapped) => {
          this.vardiyaPlanlari = mapped;
        })
      );
    }
    return of([...this.vardiyaPlanlari]);
  }

  personelEkle(input: Partial<Personel>): Observable<Personel> {
    const sicilNo = (input.sicilNo || '').trim().toUpperCase();
    const ad = (input.ad || '').trim();
    const soyad = (input.soyad || '').trim();
    const email = (input.email || '').trim().toLowerCase();
    const maas = Number(input.maas ?? 0);

    if (!sicilNo || !ad || !soyad || !email || !Number.isFinite(maas) || maas < 0) {
      return throwError(() => new Error('Sicil no, ad, soyad, e-posta ve geçerli maaş zorunludur.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiEmployeeDto>('/hr/employees', {
          sicilNo,
          ad,
          soyad,
          telefon: (input.telefon || '').trim(),
          email,
          dogumTarihi: input.dogumTarihi ? toIstanbulIsoDate(input.dogumTarihi) : undefined,
          cinsiyet: input.cinsiyet || 'Belirtilmedi',
          adres: input.adres || '',
          pozisyon: input.pozisyon || 'Personel',
          departman: input.departman || 'Genel',
          maasKurus: tryToKurus(maas),
          iseBaslamaTarihi: input.iseBaslamaTarihi ? toIstanbulIsoDate(input.iseBaslamaTarihi) : undefined,
          durum: input.durum || 'Aktif',
          unvan: input.unvan || '',
          deneyimYili: Math.max(0, Math.round(Number(input.deneyimYili ?? 0))),
        })
        .pipe(
          map(mapApiEmployeeToPersonel),
          tap((created) => {
            this.personeller = [created, ...this.personeller.filter((p) => p.id !== created.id)];
            this.personelSubject.next([...this.personeller]);
          })
        );
    }

    if (this.personeller.some((p) => p.sicilNo.toUpperCase() === sicilNo)) {
      return throwError(() => new Error('Bu sicil numarası zaten kayıtlı.'));
    }

    const created: Personel = {
      id: generateSecureId('emp'),
      sicilNo,
      ad,
      soyad,
      telefon: (input.telefon || '').trim(),
      email,
      dogumTarihi: input.dogumTarihi ? new Date(input.dogumTarihi) : new Date('1990-01-01'),
      cinsiyet: input.cinsiyet || 'Belirtilmedi',
      adres: input.adres || '',
      pozisyon: input.pozisyon || 'Personel',
      departman: input.departman || 'Genel',
      maas,
      iseBaslamaTarihi: input.iseBaslamaTarihi ? new Date(input.iseBaslamaTarihi) : new Date(),
      durum: input.durum || 'Aktif',
      unvan: input.unvan || '',
      deneyimYili: Math.max(0, Math.round(Number(input.deneyimYili ?? 0))),
    };

    this.personeller.unshift(created);
    this.persist();
    return of(created);
  }

  personelGuncelle(id: string, patch: Partial<Personel>): Observable<Personel> {
    if (this.appMode.isServerMode()) {
      const payload: Record<string, unknown> = { ...patch };
      if (patch.maas !== undefined) {
        payload['maasKurus'] = tryToKurus(Number(patch.maas));
      }
      return this.api.patch<ApiEmployeeDto>(`/hr/employees/${encodeURIComponent(id)}`, payload).pipe(
        map(mapApiEmployeeToPersonel),
        tap((updated) => {
          const idx = this.personeller.findIndex((p) => p.id === id);
          if (idx >= 0) this.personeller[idx] = updated;
          else this.personeller.unshift(updated);
          this.personelSubject.next([...this.personeller]);
        })
      );
    }

    const idx = this.personeller.findIndex((p) => p.id === id);
    if (idx === -1) {
      return throwError(() => new Error('Personel bulunamadı.'));
    }
    const nextSicil = (patch.sicilNo || this.personeller[idx].sicilNo).trim().toUpperCase();
    if (this.personeller.some((p) => p.id !== id && p.sicilNo.toUpperCase() === nextSicil)) {
      return throwError(() => new Error('Bu sicil numarası başka bir personele aittir.'));
    }
    this.personeller[idx] = {
      ...this.personeller[idx],
      ...patch,
      id,
      sicilNo: nextSicil,
    };
    this.persist();
    return of(this.personeller[idx]);
  }

  izinTalebiEkle(input: {
    personelId: string;
    izinTipi: string;
    baslangicTarihi: Date | string;
    bitisTarihi: Date | string;
    aciklama?: string;
  }): Observable<IzinTalebi> {
    const start = new Date(input.baslangicTarihi);
    const end = new Date(input.bitisTarihi);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return throwError(() => new Error('Geçersiz izin tarihleri.'));
    }
    if (toIstanbulIsoDate(end) < toIstanbulIsoDate(start)) {
      return throwError(() => new Error('İzin bitiş tarihi başlangıç tarihinden önce olamaz.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiLeaveDto>('/hr/leaves', {
          personelId: input.personelId,
          izinTipi: input.izinTipi || 'Yıllık İzin',
          baslangicTarihi: toIstanbulIsoDate(start),
          bitisTarihi: toIstanbulIsoDate(end),
          aciklama: input.aciklama || '',
        })
        .pipe(
          map(mapApiLeaveToIzinTalebi),
          tap((created) => {
            this.izinTalepleri.unshift(created);
          })
        );
    }

    const emp = this.personeller.find((p) => p.id === input.personelId);
    if (!emp) {
      return throwError(() => new Error('Personel bulunamadı.'));
    }

    const diffDays = Math.floor((Date.parse(toIstanbulIsoDate(end)) - Date.parse(toIstanbulIsoDate(start))) / 86_400_000) + 1;
    const created: IzinTalebi = {
      id: generateSecureId('lv'),
      personelId: emp.id,
      personelAdi: `${emp.ad} ${emp.soyad}`,
      izinTipi: input.izinTipi || 'Yıllık İzin',
      baslangicTarihi: start,
      bitisTarihi: end,
      gun: Math.max(1, diffDays),
      aciklama: input.aciklama || '',
      durum: 'Bekliyor',
      talepTarihi: new Date(),
    };

    this.izinTalepleri.unshift(created);
    this.persist();
    return of(created);
  }

  izinDurumGuncelle(id: string, durum: 'Onaylandı' | 'Reddedildi'): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      const action = durum === 'Onaylandı' ? 'approve' : 'reject';
      return this.api.patch<{ ok: boolean }>(`/hr/leaves/${encodeURIComponent(id)}/${action}`, {}).pipe(
        tap(() => {
          const leave = this.izinTalepleri.find((i) => i.id === id);
          if (leave) leave.durum = durum;
        }),
        map(() => true)
      );
    }

    const leave = this.izinTalepleri.find((i) => i.id === id);
    if (!leave) return of(false);
    leave.durum = durum;
    if (durum === 'Onaylandı') {
      const emp = this.personeller.find((p) => p.id === leave.personelId);
      if (emp) {
        emp.durum = 'İzinli';
      }
    }
    this.persist();
    return of(true);
  }

  vardiyaEkle(input: {
    personelId: string;
    tarih: Date | string;
    vardiya: VardiyaPlani['vardiya'];
    baslangicSaati: string;
    bitisSaati: string;
  }): Observable<VardiyaPlani> {
    const tarih = new Date(input.tarih);
    const dateIso = toIstanbulIsoDate(tarih);
    if (!dateIso) {
      return throwError(() => new Error('Geçersiz vardiya tarihi.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiShiftDto>('/hr/shifts', {
          personelId: input.personelId,
          tarih: dateIso,
          vardiya: input.vardiya,
          baslangicSaati: input.baslangicSaati,
          bitisSaati: input.bitisSaati,
        })
        .pipe(
          map(mapApiShiftToVardiyaPlani),
          tap((created) => {
            this.vardiyaPlanlari.unshift(created);
          })
        );
    }

    const emp = this.personeller.find((p) => p.id === input.personelId);
    if (!emp) {
      return throwError(() => new Error('Personel bulunamadı.'));
    }

    const sMin = timeToMinutes(input.baslangicSaati);
    const eMin = timeToMinutes(input.bitisSaati);
    if (sMin < 0 || eMin < 0 || sMin === eMin) {
      return throwError(() => new Error('Geçersiz vardiya saat aralığı.'));
    }
    if (input.vardiya === 'Gündüz' && eMin <= sMin) {
      return throwError(() => new Error('Gündüz vardiyasında bitiş saati başlangıç saatinden sonra olmalıdır.'));
    }

    const norm = (s: number, e: number): [number, number] => (e <= s ? [s, e + 1440] : [s, e]);
    const [newS, newE] = norm(sMin, eMin);

    const hasOverlap = this.vardiyaPlanlari.some((v) => {
      if (v.personelId !== emp.id || toIstanbulIsoDate(v.tarih) !== dateIso) return false;
      const [exS, exE] = norm(timeToMinutes(v.baslangicSaati), timeToMinutes(v.bitisSaati));
      return newS < exE && exS < newE;
    });

    if (hasOverlap) {
      return throwError(() => new Error('Bu personel için seçilen tarihte çakışan vardiya bulunmaktadır.'));
    }

    const created: VardiyaPlani = {
      id: generateSecureId('shf'),
      personelId: emp.id,
      personelAdi: `${emp.ad} ${emp.soyad}`,
      tarih,
      vardiya: input.vardiya,
      baslangicSaati: input.baslangicSaati,
      bitisSaati: input.bitisSaati,
    };

    this.vardiyaPlanlari.unshift(created);
    this.persist();
    return of(created);
  }
}
