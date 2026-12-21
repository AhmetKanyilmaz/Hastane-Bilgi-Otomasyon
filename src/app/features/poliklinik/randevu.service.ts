import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Randevu, Muayene, Poliklinik, RandevuSlot } from '../../models/randevu.model';
import { DemoRepositoryService } from '../../core/data/demo-repository.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import { ApiClientService } from '../../core/runtime/api-client.service';
import {
  ApiAppointmentDto,
  ApiExaminationDto,
  mapApiAppointmentToRandevu,
  mapApiExaminationToMuayene,
} from '../../core/api/hbys-dto.mapper';
import { HastaService } from '../hasta/hasta.service';
import {
  generateSecureId,
  getTurkishDayName,
  minutesToTime,
  nowIstanbulMinutes,
  timeToMinutes,
  toIstanbulIsoDate,
  todayIstanbulIso,
} from '../../core/utils/format-tr.util';

const DEMO_APPOINTMENTS_KEY = 'appointments';
const DEMO_EXAMS_KEY = 'examinations_v2';

@Injectable({
  providedIn: 'root',
})
export class RandevuService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly hastaService = inject(HastaService);

  private randevular: Randevu[] = [];
  private muayeneler: Muayene[] = [];
  private readonly randevularSubject = new BehaviorSubject<Randevu[]>([]);
  public readonly randevular$ = this.randevularSubject.asObservable();

  private readonly poliklinikler: Poliklinik[] = [
    {
      id: '1',
      adi: 'Dahiliye',
      kod: 'DAH',
      aciklama: 'İç hastalıkları polikliniği',
      aktif: true,
      doktorlar: [
        {
          id: 'pd1',
          doktorId: '1',
          doktorAdi: 'Uzm. Dr. Ahmet Yılmaz',
          uzmanlik: 'İç Hastalıkları',
          aktif: true,
          calismaSaatleri: [
            { gun: 'Pazartesi', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Salı', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Çarşamba', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Perşembe', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Cuma', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Cumartesi', baslangic: '09:00', bitis: '13:00', randevuSuresi: 30 },
          ],
        },
      ],
    },
    {
      id: '2',
      adi: 'Kardiyoloji',
      kod: 'KAR',
      aciklama: 'Kalp ve damar hastalıkları',
      aktif: true,
      doktorlar: [
        {
          id: 'pd2',
          doktorId: '2',
          doktorAdi: 'Doç. Dr. Fatma Demir',
          uzmanlik: 'Kardiyoloji',
          aktif: true,
          calismaSaatleri: [
            { gun: 'Pazartesi', baslangic: '08:00', bitis: '16:00', randevuSuresi: 30 },
            { gun: 'Salı', baslangic: '08:00', bitis: '16:00', randevuSuresi: 30 },
            { gun: 'Çarşamba', baslangic: '08:00', bitis: '16:00', randevuSuresi: 30 },
            { gun: 'Perşembe', baslangic: '08:00', bitis: '16:00', randevuSuresi: 30 },
            { gun: 'Cuma', baslangic: '08:00', bitis: '16:00', randevuSuresi: 30 },
          ],
        },
      ],
    },
    {
      id: '3',
      adi: 'Ortopedi',
      kod: 'ORT',
      aciklama: 'Ortopedi ve travmatoloji',
      aktif: true,
      doktorlar: [
        {
          id: 'pd3',
          doktorId: '3',
          doktorAdi: 'Prof. Dr. Mehmet Özkan',
          uzmanlik: 'Ortopedi',
          aktif: true,
          calismaSaatleri: [
            { gun: 'Pazartesi', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Salı', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Çarşamba', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Perşembe', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
            { gun: 'Cuma', baslangic: '09:00', bitis: '17:00', randevuSuresi: 30 },
          ],
        },
      ],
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

  private buildInitialRandevular(): Randevu[] {
    const today = new Date();
    return [
      {
        id: '1',
        hastaId: '1',
        hastaTcKimlik: '10000000146',
        hastaAdi: 'Ahmet',
        hastaSoyadi: 'Yılmaz',
        doktorId: '1',
        doktorAdi: 'Dr. Ahmet Yılmaz',
        poliklinikId: '1',
        poliklinikAdi: 'Dahiliye',
        randevuTarihi: today,
        randevuSaati: '09:00',
        durum: 'Bekliyor',
        randevuTuru: 'Kontrol',
        oncelik: 'Normal',
        sikayet: 'Tansiyon kontrolü',
        olusturmaTarihi: today,
        telefonRandevu: false,
        onlineRandevu: true,
      },
      {
        id: '2',
        hastaId: '2',
        hastaTcKimlik: '20000000238',
        hastaAdi: 'Fatma',
        hastaSoyadi: 'Demir',
        doktorId: '1',
        doktorAdi: 'Dr. Ahmet Yılmaz',
        poliklinikId: '1',
        poliklinikAdi: 'Dahiliye',
        randevuTarihi: today,
        randevuSaati: '09:30',
        durum: 'Bekliyor',
        randevuTuru: 'İlk Muayene',
        oncelik: 'Normal',
        sikayet: 'Rutin kontrol',
        olusturmaTarihi: today,
        telefonRandevu: true,
        onlineRandevu: false,
      },
      {
        id: '3',
        hastaId: '3',
        hastaTcKimlik: '30000000320',
        hastaAdi: 'Mehmet',
        hastaSoyadi: 'Kaya',
        doktorId: '2',
        doktorAdi: 'Doç. Dr. Fatma Demir',
        poliklinikId: '2',
        poliklinikAdi: 'Kardiyoloji',
        randevuTarihi: today,
        randevuSaati: '10:00',
        durum: 'Tamamlandı',
        randevuTuru: 'Kontrol',
        oncelik: 'Normal',
        sikayet: 'Kardiyoloji kontrolü',
        olusturmaTarihi: today,
        telefonRandevu: false,
        onlineRandevu: false,
      },
    ];
  }

  private buildInitialMuayeneler(): Muayene[] {
    return [
      {
        id: 'exm_seed_1',
        randevuId: '1',
        hastaId: '1',
        hastaTcKimlik: '10000000146',
        hastaAdi: 'Ahmet',
        hastaSoyadi: 'Yılmaz',
        doktorId: '1',
        doktorAdi: 'Dr. Ahmet Yılmaz',
        poliklinikId: '1',
        poliklinikAdi: 'Dahiliye',
        muayeneTarihi: new Date('2025-11-15T09:00:00'),
        muayeneSaati: '09:00',
        sikayet: 'Rutin tansiyon kontrolü',
        fizikMuayene: 'TA: 125/80 mmHg, Nabız: 74/dk',
        tani: 'Hipertansiyon takibi (sentetik demo)',
        tedavi: 'Yaşam tarzı önerileri',
        receteler: [],
        tahliller: [],
        durum: 'Tamamlandı',
        olusturmaTarihi: new Date('2025-11-15T09:00:00'),
      },
      {
        id: 'exm_seed_3',
        randevuId: '3',
        hastaId: '3',
        hastaTcKimlik: '30000000320',
        hastaAdi: 'Mehmet',
        hastaSoyadi: 'Kaya',
        doktorId: '2',
        doktorAdi: 'Doç. Dr. Fatma Demir',
        poliklinikId: '2',
        poliklinikAdi: 'Kardiyoloji',
        muayeneTarihi: new Date(),
        muayeneSaati: '10:00',
        sikayet: 'Kardiyoloji rutin kontrolü',
        fizikMuayene: 'TA: 125/80 mmHg, Nabız: 74/dk',
        tani: 'Rutin Kontrol',
        tedavi: 'Yaşam tarzı önerileri',
        receteler: [],
        tahliller: [],
        durum: 'Tamamlandı',
        olusturmaTarihi: new Date(),
      },
    ];
  }

  private hydrate(): void {
    this.randevular = this.demoRepo.read<Randevu[]>(DEMO_APPOINTMENTS_KEY, () => this.buildInitialRandevular());
    this.muayeneler = this.demoRepo.read<Muayene[]>(DEMO_EXAMS_KEY, () => this.buildInitialMuayeneler());
    this.randevularSubject.next([...this.randevular]);
  }

  private persistRandevular(): void {
    this.demoRepo.write(DEMO_APPOINTMENTS_KEY, this.randevular);
    this.randevularSubject.next([...this.randevular]);
  }

  private persistMuayeneler(): void {
    this.demoRepo.write(DEMO_EXAMS_KEY, this.muayeneler);
  }

  getRandevular(): Observable<Randevu[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiAppointmentDto[]>('/appointments').pipe(
        map((rows) => rows.map(mapApiAppointmentToRandevu)),
        tap((mapped) => {
          this.randevular = mapped;
          this.randevularSubject.next([...mapped]);
        })
      );
    }
    return of([...this.randevular]);
  }

  getSnapshot(): Randevu[] {
    return [...this.randevular];
  }

  getRandevuById(id: string): Observable<Randevu | undefined> {
    if (this.appMode.isServerMode()) {
      return this.getRandevular().pipe(map((list) => list.find((r) => r.id === id)));
    }
    return of(this.randevular.find((r) => r.id === id));
  }

  getRandevularByHasta(hastaId: string): Observable<Randevu[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<ApiAppointmentDto[]>(`/appointments?patientId=${encodeURIComponent(hastaId)}`)
        .pipe(map((rows) => rows.map(mapApiAppointmentToRandevu)));
    }
    return of(this.randevular.filter((r) => r.hastaId === hastaId));
  }

  getRandevularByTarih(tarih: Date): Observable<Randevu[]> {
    const iso = toIstanbulIsoDate(tarih);
    if (this.appMode.isServerMode()) {
      return this.api
        .get<ApiAppointmentDto[]>(`/appointments?date=${encodeURIComponent(iso)}`)
        .pipe(map((rows) => rows.map(mapApiAppointmentToRandevu)));
    }
    return of(this.randevular.filter((r) => toIstanbulIsoDate(r.randevuTarihi) === iso));
  }

  isSlotBooked(doktorId: string, tarih: Date | string, saat: string, excludeId?: string): boolean {
    const iso = toIstanbulIsoDate(tarih);
    return this.randevular.some(
      (r) =>
        r.id !== excludeId &&
        String(r.doktorId) === String(doktorId) &&
        toIstanbulIsoDate(r.randevuTarihi) === iso &&
        r.randevuSaati === saat &&
        r.durum !== 'İptal'
    );
  }

  randevuKaydet(randevu: Partial<Randevu>, options?: { allowSameDayAnyTime?: boolean }): Observable<Randevu> {
    const hastaId = String(randevu.hastaId || '').trim();
    const doktorId = String(randevu.doktorId || '').trim();
    const saat = String(randevu.randevuSaati || '').trim();
    const tarih = randevu.randevuTarihi ? new Date(randevu.randevuTarihi) : null;

    if (!hastaId || !doktorId || !tarih || Number.isNaN(tarih.getTime()) || timeToMinutes(saat) < 0) {
      return throwError(() => new Error('Hasta, doktor, geçerli tarih ve saat zorunludur.'));
    }

    const dateIso = toIstanbulIsoDate(tarih);

    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiAppointmentDto>('/appointments', {
          hastaId,
          doktorId,
          tarih: dateIso,
          saat,
          randevuTuru: randevu.randevuTuru || 'İlk Muayene',
          oncelik: randevu.oncelik || 'Normal',
          sikayet: randevu.sikayet,
          notlar: randevu.notlar,
        })
        .pipe(
          map(mapApiAppointmentToRandevu),
          tap((created) => {
            this.randevular = [created, ...this.randevular.filter((r) => r.id !== created.id)];
            this.randevularSubject.next([...this.randevular]);
          })
        );
    }

    const hasta = this.hastaService.getSnapshot().find((h) => h.id === hastaId);
    if (!hasta || hasta.aktif === false) {
      return throwError(() => new Error('Geçersiz veya pasif hasta için randevu oluşturulamaz.'));
    }

    const todayIso = todayIstanbulIso();
    if (dateIso < todayIso) {
      return throwError(() => new Error('Geçmiş tarihe randevu oluşturulamaz.'));
    }
    if (!options?.allowSameDayAnyTime && dateIso === todayIso && timeToMinutes(saat) <= nowIstanbulMinutes()) {
      return throwError(() => new Error('Geçmiş saat dilimine randevu oluşturulamaz.'));
    }

    if (this.isSlotBooked(doktorId, dateIso, saat)) {
      return throwError(() => new Error('Seçilen doktor ve saat diliminde zaten aktif bir randevu bulunmaktadır.'));
    }

    const yeniRandevu: Randevu = {
      id: generateSecureId('apt'),
      hastaId: hasta.id,
      hastaTcKimlik: hasta.tcKimlik,
      hastaAdi: hasta.ad,
      hastaSoyadi: hasta.soyad,
      doktorId,
      doktorAdi: randevu.doktorAdi || 'Dr. Ahmet Yılmaz',
      poliklinikId: String(randevu.poliklinikId || '1'),
      poliklinikAdi: randevu.poliklinikAdi || 'Dahiliye',
      randevuTarihi: tarih,
      randevuSaati: saat,
      durum: 'Bekliyor',
      randevuTuru: randevu.randevuTuru || 'İlk Muayene',
      oncelik: randevu.oncelik || 'Normal',
      sikayet: randevu.sikayet,
      notlar: randevu.notlar,
      olusturmaTarihi: new Date(),
      telefonRandevu: randevu.telefonRandevu || false,
      onlineRandevu: randevu.onlineRandevu || false,
    };

    this.randevular.unshift(yeniRandevu);
    this.persistRandevular();
    return of(yeniRandevu);
  }

  randevuGuncelle(id: string, guncellenenVeri: Partial<Randevu>): Observable<Randevu> {
    if (this.appMode.isServerMode()) {
      const payload: Record<string, unknown> = {
        durum: guncellenenVeri.durum,
        sikayet: guncellenenVeri.sikayet,
        notlar: guncellenenVeri.notlar,
        saat: guncellenenVeri.randevuSaati,
      };
      if (guncellenenVeri.randevuTarihi) {
        payload['tarih'] = toIstanbulIsoDate(guncellenenVeri.randevuTarihi);
      }
      return this.api.patch<ApiAppointmentDto>(`/appointments/${encodeURIComponent(id)}`, payload).pipe(
        map(mapApiAppointmentToRandevu),
        tap((updated) => {
          const idx = this.randevular.findIndex((r) => r.id === id);
          if (idx >= 0) this.randevular[idx] = updated;
          else this.randevular.unshift(updated);
          this.randevularSubject.next([...this.randevular]);
        })
      );
    }

    const index = this.randevular.findIndex((r) => r.id === id);
    if (index === -1) {
      return throwError(() => new Error('Randevu bulunamadı.'));
    }

    const existing = this.randevular[index];
    const nextDoktorId = String(guncellenenVeri.doktorId ?? existing.doktorId);
    const nextTarih = guncellenenVeri.randevuTarihi ? new Date(guncellenenVeri.randevuTarihi) : existing.randevuTarihi;
    const nextSaat = guncellenenVeri.randevuSaati ?? existing.randevuSaati;
    const nextDurum = guncellenenVeri.durum ?? existing.durum;

    if (nextDurum !== 'İptal' && this.isSlotBooked(nextDoktorId, nextTarih, nextSaat, id)) {
      return throwError(() => new Error('Güncellenmek istenen doktor ve saat dilimi dolu.'));
    }

    this.randevular[index] = {
      ...existing,
      ...guncellenenVeri,
      guncellemeTarihi: new Date(),
    };
    this.persistRandevular();
    return of(this.randevular[index]);
  }

  randevuIptal(id: string, iptalNedeni?: string): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ ok: boolean }>(`/appointments/${encodeURIComponent(id)}/cancel`, {
          iptalNedeni: iptalNedeni || 'Kullanıcı tarafından iptal edildi',
        })
        .pipe(
          tap(() => {
            const idx = this.randevular.findIndex((r) => r.id === id);
            if (idx >= 0) {
              this.randevular[idx] = { ...this.randevular[idx], durum: 'İptal' };
              this.randevularSubject.next([...this.randevular]);
            }
          }),
          map(() => true)
        );
    }

    const index = this.randevular.findIndex((r) => r.id === id);
    if (index === -1) return of(false);
    if (this.randevular[index].durum === 'Tamamlandı') {
      return throwError(() => new Error('Tamamlanmış randevu iptal edilemez.'));
    }

    this.randevular[index] = {
      ...this.randevular[index],
      durum: 'İptal',
      notlar: `${this.randevular[index].notlar || ''} İptal nedeni: ${iptalNedeni || 'Belirtilmedi'}`.trim(),
      guncellemeTarihi: new Date(),
    };
    this.persistRandevular();
    return of(true);
  }

  // --- Muayene ---

  getMuayeneler(): Observable<Muayene[]> {
    return of([...this.muayeneler]);
  }

  getMuayeneById(id: string): Observable<Muayene | undefined> {
    return of(this.muayeneler.find((m) => m.id === id));
  }

  getMuayenelerByHasta(hastaId: string): Observable<Muayene[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<ApiExaminationDto[]>(`/patients/${encodeURIComponent(hastaId)}/examinations`)
        .pipe(map((rows) => rows.map(mapApiExaminationToMuayene)));
    }
    return of(this.muayeneler.filter((m) => m.hastaId === hastaId));
  }

  muayeneKaydet(muayene: Partial<Muayene>): Observable<Muayene> {
    if (this.appMode.isServerMode()) {
      return this.api
        .post<ApiExaminationDto>('/examinations', {
          hastaId: muayene.hastaId,
          randevuId: muayene.randevuId || undefined,
          sikayet: muayene.sikayet || '',
          fizikMuayene: muayene.fizikMuayene || '',
          tani: muayene.tani || '',
          tedavi: muayene.tedavi || '',
          notlar: muayene.notlar || '',
        })
        .pipe(map(mapApiExaminationToMuayene));
    }

    if (!muayene.hastaId || !muayene.doktorId) {
      return throwError(() => new Error('Muayene kaydı için geçerli hastaId ve doktorId zorunludur.'));
    }

    const yeniMuayene: Muayene = {
      id: generateSecureId('exm'),
      randevuId: muayene.randevuId || '',
      hastaId: muayene.hastaId,
      hastaTcKimlik: muayene.hastaTcKimlik || '',
      hastaAdi: muayene.hastaAdi || '',
      hastaSoyadi: muayene.hastaSoyadi || '',
      doktorId: muayene.doktorId,
      doktorAdi: muayene.doktorAdi || '',
      poliklinikId: muayene.poliklinikId || '1',
      poliklinikAdi: muayene.poliklinikAdi || 'Dahiliye',
      muayeneTarihi: muayene.muayeneTarihi ? new Date(muayene.muayeneTarihi) : new Date(),
      muayeneSaati: muayene.muayeneSaati || minutesToTime(nowIstanbulMinutes()),
      sikayet: muayene.sikayet || '',
      anamnez: muayene.anamnez,
      fizikMuayene: muayene.fizikMuayene,
      tani: muayene.tani,
      tedavi: muayene.tedavi,
      receteler: muayene.receteler || [],
      tahliller: muayene.tahliller || [],
      notlar: muayene.notlar,
      kontrol: muayene.kontrol,
      durum: muayene.durum || 'Tamamlandı',
      olusturmaTarihi: new Date(),
    };

    this.muayeneler.unshift(yeniMuayene);
    this.persistMuayeneler();
    return of(yeniMuayene);
  }

  getPoliklinikler(): Observable<Poliklinik[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<Array<{ id: string; ad: string; kod: string; aciklama?: string; aktif?: boolean }>>('/departments')
        .pipe(
          map((depts) =>
            depts.map((d) => ({
              id: d.id,
              adi: d.ad,
              kod: d.kod,
              aciklama: d.aciklama || '',
              aktif: d.aktif !== false,
              doktorlar: [],
            }))
          )
        );
    }
    return of(this.poliklinikler);
  }

  randevuAra(kriterler: Record<string, any>): Observable<Randevu[]> {
    let sonuclar = [...this.randevular];

    if (kriterler['hastaTcKimlik']) {
      sonuclar = sonuclar.filter((r) => r.hastaTcKimlik.includes(String(kriterler['hastaTcKimlik'])));
    }
    if (kriterler['hastaAdi']) {
      const arama = String(kriterler['hastaAdi']).toLowerCase();
      sonuclar = sonuclar.filter(
        (r) => r.hastaAdi.toLowerCase().includes(arama) || r.hastaSoyadi.toLowerCase().includes(arama)
      );
    }
    if (kriterler['doktorAdi']) {
      const arama = String(kriterler['doktorAdi']).toLowerCase();
      sonuclar = sonuclar.filter((r) => r.doktorAdi.toLowerCase().includes(arama));
    }
    if (kriterler['poliklinikId']) {
      sonuclar = sonuclar.filter((r) => r.poliklinikId === String(kriterler['poliklinikId']));
    }
    if (kriterler['durum']) {
      sonuclar = sonuclar.filter((r) => r.durum === String(kriterler['durum']));
    }
    if (kriterler['baslangicTarihi'] && kriterler['bitisTarihi']) {
      const basIso = toIstanbulIsoDate(kriterler['baslangicTarihi']);
      const bitIso = toIstanbulIsoDate(kriterler['bitisTarihi']);
      sonuclar = sonuclar.filter((r) => {
        const dIso = toIstanbulIsoDate(r.randevuTarihi);
        return Boolean(dIso) && dIso >= basIso && dIso <= bitIso;
      });
    }

    return of(sonuclar);
  }

  getRandevuIstatistikleri(): Observable<{
    toplamRandevu: number;
    bugunkuRandevu: number;
    bekleyenRandevu: number;
    tamamlananRandevu: number;
    iptalRandevu: number;
    toplamMuayene: number;
    bugunMuayene: number;
  }> {
    const todayIso = todayIstanbulIso();
    return of({
      toplamRandevu: this.randevular.length,
      bugunkuRandevu: this.randevular.filter((r) => toIstanbulIsoDate(r.randevuTarihi) === todayIso).length,
      bekleyenRandevu: this.randevular.filter((r) => r.durum === 'Bekliyor' || r.durum === 'Geldi' || r.durum === 'Devam Ediyor').length,
      tamamlananRandevu: this.randevular.filter((r) => r.durum === 'Tamamlandı').length,
      iptalRandevu: this.randevular.filter((r) => r.durum === 'İptal').length,
      toplamMuayene: this.muayeneler.length,
      bugunMuayene: this.muayeneler.filter((m) => toIstanbulIsoDate(m.muayeneTarihi) === todayIso).length,
    });
  }

  /**
   * Deterministic slot calculation based on doctor working hours & existing non-cancelled appointments.
   * No Math.random().
   */
  getMusaitSlotlar(poliklinikId: string, tarih: Date, doktorId?: string): Observable<RandevuSlot[]> {
    const dateIso = toIstanbulIsoDate(tarih);
    const todayIso = todayIstanbulIso();
    if (!dateIso || dateIso < todayIso) {
      return of([]);
    }

    if (this.appMode.isServerMode()) {
      const targetDoc = doktorId || 'doc_ahmet';
      return this.api
        .get<Array<{ saat: string; musait: boolean; doktorId: string; doktorAdi: string }>>(
          `/appointments/slots?doctorId=${encodeURIComponent(targetDoc)}&date=${encodeURIComponent(dateIso)}`
        )
        .pipe(
          map((slots) =>
            slots.map((s) => ({
              tarih,
              saat: s.saat,
              musait: s.musait,
              doktorId: s.doktorId,
              doktorAdi: s.doktorAdi,
            }))
          )
        );
    }

    const pol = this.poliklinikler.find((p) => p.id === poliklinikId || p.kod === poliklinikId) ?? this.poliklinikler[0];
    const doc = pol?.doktorlar.find((d) => d.aktif);
    if (!doc) return of([]);

    const gunAdi = getTurkishDayName(dateIso);
    const calisma = doc.calismaSaatleri.find((cs) => cs.gun === gunAdi);
    if (!calisma) return of([]);

    const startMin = timeToMinutes(calisma.baslangic);
    const endMin = timeToMinutes(calisma.bitis);
    const step = calisma.randevuSuresi || 30;
    const nowMin = dateIso === todayIso ? nowIstanbulMinutes() : -1;

    const slotlar: RandevuSlot[] = [];
    for (let t = startMin; t < endMin; t += step) {
      const saat = minutesToTime(t);
      const isPast = dateIso === todayIso && t <= nowMin;
      slotlar.push({
        tarih,
        saat,
        musait: !isPast && !this.isSlotBooked(doc.doktorId, dateIso, saat),
        doktorId: doc.doktorId,
        doktorAdi: doc.doktorAdi,
      });
    }
    return of(slotlar);
  }
}
