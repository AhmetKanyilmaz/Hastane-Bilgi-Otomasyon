import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Doktor, Poliklinik, POLIKLINIKLER, Gun, RandevuSlot, YeniRandevu } from '../models/poliklinik.model';
import { Randevu as MuayeneRandevu, Muayene, Istem } from '../models/muayene.model';
import { Randevu as TakipRandevu } from '../models/randevu.model';
import { Hasta } from '../models/hasta.model';
import { HastaService } from '../features/hasta/hasta.service';
import { RandevuService } from '../features/poliklinik/randevu.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { AuthService } from './auth.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import {
  generateSecureId,
  getTurkishDayName,
  minutesToTime,
  nowIstanbulMinutes,
  timeToMinutes,
  toIstanbulIsoDate,
  todayIstanbulIso,
} from '../core/utils/format-tr.util';

@Injectable({
  providedIn: 'root',
})
export class PoliklinikService {
  private readonly doktorlar: Doktor[] = [
    {
      id: 1,
      ad: 'Ahmet',
      soyad: 'Yılmaz',
      unvan: 'Uzm. Dr.',
      tcKimlik: '10000000146',
      telefon: '0532 100 0001',
      email: 'dr.ahmet@hastane.com',
      poliklinikId: 1,
      poliklinikAdi: 'Dahiliye',
      uzmanlikAlani: 'İç Hastalıkları',
      deneyimYil: 14,
      aktif: true,
      diploma: [{ tip: 'Uzmanlik', universite: 'İstanbul Üniversitesi', bolum: 'İç Hastalıkları', yil: 2012 }],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMARTESI, baslangic: '09:00', bitis: '13:00', aktif: true },
      ],
    },
    {
      id: 2,
      ad: 'Fatma',
      soyad: 'Demir',
      unvan: 'Doç. Dr.',
      tcKimlik: '20000000238',
      telefon: '0532 100 0002',
      email: 'fatma.demir@hastane.com',
      poliklinikId: 2,
      poliklinikAdi: 'Kardiyoloji',
      uzmanlikAlani: 'Kardiyoloji',
      deneyimYil: 12,
      aktif: true,
      diploma: [{ tip: 'Uzmanlik', universite: 'Hacettepe Üniversitesi', bolum: 'Kardiyoloji', yil: 2014 }],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.SALI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '08:00', bitis: '16:00', aktif: true },
      ],
    },
    {
      id: 3,
      ad: 'Mehmet',
      soyad: 'Özkan',
      unvan: 'Prof. Dr.',
      tcKimlik: '30000000320',
      telefon: '0532 100 0003',
      email: 'mehmet.ozkan@hastane.com',
      poliklinikId: 8,
      poliklinikAdi: 'Ortopedi ve Travmatoloji',
      uzmanlikAlani: 'Ortopedi',
      deneyimYil: 18,
      aktif: true,
      diploma: [{ tip: 'Uzmanlik', universite: 'Ankara Üniversitesi', bolum: 'Ortopedi', yil: 2008 }],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true },
      ],
    },
    {
      id: 4,
      ad: 'Elif',
      soyad: 'Arslan',
      unvan: 'Uzm. Dr.',
      tcKimlik: '40000000412',
      telefon: '0532 100 0004',
      email: 'elif.arslan@hastane.com',
      poliklinikId: 6,
      poliklinikAdi: 'Kulak Burun Boğaz (KBB)',
      uzmanlikAlani: 'Kulak Burun Boğaz',
      deneyimYil: 9,
      aktif: true,
      diploma: [{ tip: 'Uzmanlik', universite: 'Gazi Üniversitesi', bolum: 'KBB', yil: 2016 }],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true },
      ],
    },
  ];

  private selectedPatientSubject = new BehaviorSubject<Hasta | null>(null);
  public selectedPatient$ = this.selectedPatientSubject.asObservable();

  private readonly hastaService = inject(HastaService);
  private readonly randevuService = inject(RandevuService);
  private readonly labService = inject(LabService);
  private readonly radyolojiService = inject(RadyolojiService);
  private readonly faturalandirmaService = inject(FaturalandirmaService);
  private readonly authService = inject(AuthService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);

  getPoliklinikler(): Observable<Poliklinik[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<Array<{ id: string; ad: string; kod: string; aciklama?: string; aktif?: boolean }>>('/departments')
        .pipe(
          map((rows) =>
            rows.map((r, idx) => ({
              id: (idx + 1) as number,
              ad: r.ad,
              kod: r.kod,
              aciklama: r.aciklama || '',
              aktif: r.aktif !== false,
              kat: '1. Kat',
              odaSayisi: 4,
              doktorSayisi: 1,
              kategori: 'Dahili' as Poliklinik['kategori'],
              renk: '#006064',
            }))
          )
        );
    }
    return of(POLIKLINIKLER);
  }

  getPoliklinikById(id: number): Observable<Poliklinik | undefined> {
    return of(POLIKLINIKLER.find((p) => p.id === id));
  }

  private serverDoktorlar: Array<Doktor & { serverId?: string }> = [];

  getDoktorlar(): Observable<Doktor[]> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<
          Array<{
            id: string;
            ad: string;
            soyad: string;
            unvan: string;
            uzmanlik: string;
            departmentId?: string;
            departmentName?: string;
            departmanAdi?: string;
            aktif?: boolean;
            calismaSaatleri: Array<{ gun: string; baslangic: string; bitis: string; aktif: boolean }>;
          }>
        >('/doctors')
        .pipe(
          map((rows) =>
            rows.map((d, idx) => ({
              id: (idx + 1) as number,
              serverId: d.id,
              ad: d.ad,
              soyad: d.soyad,
              unvan: d.unvan,
              tcKimlik: '***********',
              telefon: '',
              email: '',
              poliklinikId: 1,
              poliklinikAdi: d.departmentName || d.departmanAdi || 'Poliklinik',
              uzmanlikAlani: d.uzmanlik,
              deneyimYil: 10,
              aktif: d.aktif !== false,
              diploma: [],
              calismaSaatleri: (d.calismaSaatleri || []).map((cs) => ({
                gun: cs.gun as Gun,
                baslangic: cs.baslangic,
                bitis: cs.bitis,
                aktif: cs.aktif,
              })),
            })) as Array<Doktor & { serverId?: string }>
          ),
          tap((mapped) => {
            this.serverDoktorlar = mapped;
          })
        );
    }
    return of(this.doktorlar);
  }

  getDoktorlarByPoliklinik(poliklinikId: number): Observable<Doktor[]> {
    return of(this.doktorlar.filter((d) => d.poliklinikId === poliklinikId && d.aktif));
  }

  getDoktorById(id: number): Observable<Doktor | undefined> {
    return of(this.doktorlar.find((d) => d.id === id));
  }

  doktorAra(arama: string): Observable<Doktor[]> {
    const aramaTerimi = arama.toLowerCase();
    return of(
      this.doktorlar.filter(
        (d) =>
          `${d.ad} ${d.soyad}`.toLowerCase().includes(aramaTerimi) ||
          d.uzmanlikAlani.toLowerCase().includes(aramaTerimi) ||
          d.poliklinikAdi.toLowerCase().includes(aramaTerimi)
      )
    );
  }

  /**
   * Deterministic available slots computed strictly from doctor working hours
   * and existing non-cancelled appointments in RandevuService. No Math.random().
   */
  getMusaitRandevuSlotlari(doktorId: number, tarih: Date): Observable<RandevuSlot[]> {
    const dateIso = toIstanbulIsoDate(tarih);
    const todayIso = todayIstanbulIso();
    if (!dateIso || dateIso < todayIso) {
      return of([]);
    }

    if (this.appMode.isServerMode()) {
      const serverDoc = this.serverDoktorlar.find((d) => d.id === doktorId) ?? this.serverDoktorlar[0];
      const targetId = serverDoc?.serverId || 'doc_ahmet';
      return this.api
        .get<Array<{ saat: string; musait: boolean; doktorId: string; doktorAdi: string }>>(
          `/appointments/slots?doctorId=${encodeURIComponent(targetId)}&date=${encodeURIComponent(dateIso)}`
        )
        .pipe(
          map((slots) =>
            slots.map((s) => ({
              tarih,
              saat: s.saat,
              doktorId,
              doktorAdi: s.doktorAdi,
              poliklinikId: serverDoc?.poliklinikId || 1,
              poliklinikAdi: serverDoc?.poliklinikAdi || 'Poliklinik',
              musait: s.musait,
            }))
          )
        );
    }

    const doktor = this.doktorlar.find((d) => d.id === doktorId && d.aktif);
    if (!doktor) {
      return of([]);
    }

    const gunAdi = getTurkishDayName(dateIso);
    const calismaSaati = doktor.calismaSaatleri.find((cs) => cs.gun === gunAdi && cs.aktif);
    if (!calismaSaati) {
      return of([]);
    }

    const slotlar: RandevuSlot[] = [];
    let currentTime = timeToMinutes(calismaSaati.baslangic);
    const endTime = timeToMinutes(calismaSaati.bitis);
    const nowMin = dateIso === todayIso ? nowIstanbulMinutes() : -1;

    while (currentTime < endTime) {
      const saat = minutesToTime(currentTime);
      const isPastToday = dateIso === todayIso && currentTime <= nowMin;
      const isBooked = this.randevuService.isSlotBooked(String(doktor.id), dateIso, saat);
      slotlar.push({
        tarih,
        saat,
        doktorId: doktor.id,
        doktorAdi: `${doktor.unvan} ${doktor.ad} ${doktor.soyad}`,
        poliklinikId: doktor.poliklinikId,
        poliklinikAdi: doktor.poliklinikAdi,
        musait: !isPastToday && !isBooked,
      });
      currentTime += 30;
    }

    return of(slotlar);
  }

  /**
   * Persists a real appointment through the centralized RandevuService with full validation.
   */
  randevuAl(randevu: YeniRandevu): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      const serverDoc = this.serverDoktorlar.find((d) => d.id === Number(randevu.doktorId));
      const targetDoctorId = serverDoc?.serverId || String(randevu.doktorId);
      return this.randevuService
        .randevuKaydet({
          hastaId: String(randevu.hastaId),
          doktorId: targetDoctorId,
          doktorAdi: serverDoc ? `${serverDoc.unvan} ${serverDoc.ad} ${serverDoc.soyad}` : '',
          poliklinikId: String(serverDoc?.poliklinikId || '1'),
          poliklinikAdi: serverDoc?.poliklinikAdi || 'Poliklinik',
          randevuTarihi: randevu.tarih,
          randevuSaati: randevu.saat,
          sikayet: randevu.sikayet,
          notlar: randevu.notlar,
          oncelik: randevu.oncelik as any,
        })
        .pipe(map(() => true));
    }

    const doktor = this.doktorlar.find((d) => d.id === Number(randevu.doktorId) && d.aktif);
    if (!doktor) {
      return throwError(() => new Error('Seçilen doktor bulunamadı.'));
    }

    const dateIso = toIstanbulIsoDate(randevu.tarih);
    const gunAdi = getTurkishDayName(dateIso);
    const calisma = doktor.calismaSaatleri.find((cs) => cs.gun === gunAdi && cs.aktif);
    const reqMin = timeToMinutes(randevu.saat);
    if (!calisma || reqMin < timeToMinutes(calisma.baslangic) || reqMin >= timeToMinutes(calisma.bitis)) {
      return throwError(() => new Error('Seçilen saat doktorun çalışma saatleri dışındadır.'));
    }

    return this.randevuService
      .randevuKaydet({
        hastaId: String(randevu.hastaId),
        doktorId: String(doktor.id),
        doktorAdi: `${doktor.unvan} ${doktor.ad} ${doktor.soyad}`,
        poliklinikId: String(doktor.poliklinikId),
        poliklinikAdi: doktor.poliklinikAdi,
        randevuTarihi: randevu.tarih,
        randevuSaati: randevu.saat,
        sikayet: randevu.sikayet,
        notlar: randevu.notlar,
        oncelik: randevu.oncelik as any,
      })
      .pipe(map(() => true));
  }

  getBugununRandevulari(): Observable<MuayeneRandevu[]> {
    return this.randevuService.getRandevular().pipe(
      map((list) => list.map((r) => this.mapToMuayeneRandevu(r)))
    );
  }

  createRandevuForHasta(
    hasta: Hasta,
    options: { saat: string; tip?: string; departman?: string; oda?: string; tarih?: Date }
  ): Observable<MuayeneRandevu> {
    const activeUser = this.authService.getCurrentUser();
    if (!activeUser) {
      return throwError(() => new Error('Randevu oluşturmak için oturum açılmalıdır.'));
    }
    const tarih = options.tarih ? new Date(options.tarih) : new Date();
    return this.randevuService
      .randevuKaydet(
        {
          hastaId: hasta.id,
          doktorId: activeUser.id,
          doktorAdi: activeUser.name,
          poliklinikId: '1',
          poliklinikAdi: options.departman || activeUser.department || 'Dahiliye',
          randevuTarihi: tarih,
          randevuSaati: options.saat,
          randevuTuru: (options.tip as TakipRandevu['randevuTuru']) || 'İlk Muayene',
        },
        { allowSameDayAnyTime: true }
      )
      .pipe(map((created) => this.mapToMuayeneRandevu(created, options.oda || '101')));
  }

  getHastaDetay(hastaId: string): Observable<Hasta | null> {
    return this.hastaService.getHastaById(hastaId).pipe(map((h) => h ?? null));
  }

  selectPatient(hasta: Hasta): void {
    this.selectedPatientSubject.next(hasta);
  }

  /**
   * Returns real persisted examination history filtered strictly by hastaId.
   */
  getMuayeneTarihi(hastaId: string): Observable<Array<{ id: string; tarih: Date; doktor: string; tani: string; tedavi: string; notlar: string }>> {
    if (!hastaId) {
      return of([]);
    }
    return this.randevuService.getMuayenelerByHasta(hastaId).pipe(
      map((list) =>
        list.map((m) => ({
          id: m.id,
          tarih: new Date(m.muayeneTarihi),
          doktor: m.doktorAdi,
          tani: m.tani || '-',
          tedavi: m.tedavi || '-',
          notlar: m.notlar || '',
        }))
      )
    );
  }

  getLabSonuclari(hastaId: string): Observable<Array<{ id: string; testAdi: string; tarih: Date; durum: string; sonuclar: Record<string, string> }>> {
    if (!hastaId) return of([]);

    if (this.appMode.isServerMode()) {
      return this.api
        .get<{
          labSonuclari: Array<{
            id: string;
            testAdi: string;
            tarih: string;
            durum: string;
            sonuclar: Array<{ parametre: string; deger: string | number; birim?: string }>;
          }>;
          radyolojiRaporlari: Array<{
            id: string;
            tetkikAdi: string;
            tarih: string;
            durum: string;
            sonuc: string;
          }>;
        }>(`/patients/${encodeURIComponent(hastaId)}/results`)
        .pipe(
          map((res) => {
            const labList = (res.labSonuclari || []).map((s) => {
              const sonuclarMap: Record<string, string> = {};
              for (const item of s.sonuclar || []) {
                sonuclarMap[item.parametre] = `${item.deger} ${item.birim || ''}`.trim();
              }
              return {
                id: s.id,
                testAdi: s.testAdi,
                tarih: new Date(s.tarih),
                durum: s.durum,
                sonuclar: sonuclarMap,
              };
            });
            const radList = (res.radyolojiRaporlari || []).map((r) => ({
              id: r.id,
              testAdi: `${r.tetkikAdi} (Radyoloji)`,
              tarih: new Date(r.tarih),
              durum: r.durum,
              sonuclar: { Sonuç: r.sonuc || 'Raporlandı', Durum: r.durum },
            }));
            return [...labList, ...radList];
          })
        );
    }

    const approvedLab = this.labService.getApprovedSonuclarByHasta(hastaId).map((s) => {
      const sonuclarMap: Record<string, string> = {};
      for (const item of s.sonuclar) {
        sonuclarMap[item.parametre] = `${item.deger} ${item.birim}`.trim();
      }
      return {
        id: s.id,
        testAdi: s.testAdi,
        tarih: s.sonucTarihi,
        durum: s.durum,
        sonuclar: sonuclarMap,
      };
    });

    const approvedRad = this.radyolojiService.getApprovedByHasta(hastaId).map((r) => ({
      id: r.id,
      testAdi: `${r.tetkikAdi} (Radyoloji)`,
      tarih: r.rapor?.raporTarihi || r.istekTarihi,
      durum: r.durum,
      sonuclar: {
        Sonuç: r.rapor?.sonuc || 'Raporlandı',
        Durum: r.durum,
      },
    }));

    return of([...approvedLab, ...approvedRad]);
  }

  createIstem(
    istem: Partial<Istem> & {
      hastaId?: string;
      hastaAdi?: string;
      hastaTcKimlik?: string;
      muayeneId?: string;
    }
  ): Observable<Istem> {
    const activeUser = this.authService.getCurrentUser();
    if (!activeUser || !this.authService.hasPermission('istem:create')) {
      return throwError(() => new Error('Tetkik istemi oluşturmak için yetkili oturum zorunludur.'));
    }

    const selectedHasta = this.selectedPatientSubject.value;
    const hastaId = (istem.hastaId || selectedHasta?.id || '').trim();
    if (!hastaId) {
      return throwError(() => new Error('Tetkik istemi için geçerli bir hasta seçilmelidir.'));
    }

    const testAdi = (istem.testAdi || '').trim();
    if (!testAdi) {
      return throwError(() => new Error('Tetkik adı zorunludur.'));
    }

    if (this.appMode.isServerMode()) {
      return this.api
        .post<{ id: string; tip: 'Laboratuvar' | 'Radyoloji'; testAdi: string; durum: string }>('/orders', {
          hastaId,
          muayeneId: istem.muayeneId || undefined,
          tip: istem.tip || 'Laboratuvar',
          kategori: istem.kategori || '',
          testAdi,
          acilDurum: istem.acilDurum || false,
          doktorNotu: istem.doktorNotu,
        })
        .pipe(
          map((res) => ({
            id: res.id,
            tip: res.tip,
            kategori: istem.kategori || '',
            testAdi: res.testAdi,
            aciklama: istem.aciklama,
            acilDurum: istem.acilDurum || false,
            durum: 'Bekliyor' as const,
            istenmeTarihi: new Date(),
            doktorNotu: istem.doktorNotu,
          }))
        );
    }

    const patient = this.hastaService.getSnapshot().find((h) => h.id === hastaId);
    if (!patient) {
      return throwError(() => new Error('Belirtilen hasta kaydı bulunamadı.'));
    }

    const hastaAdi = istem.hastaAdi || `${patient.ad} ${patient.soyad}`;
    const hastaTcKimlik = istem.hastaTcKimlik || patient.tcKimlik;
    const istemId = generateSecureId('ist');

    const created: Istem = {
      id: istemId,
      tip: istem.tip || 'Laboratuvar',
      kategori: istem.kategori || '',
      testAdi,
      aciklama: istem.aciklama,
      acilDurum: istem.acilDurum || false,
      durum: 'Bekliyor',
      istenmeTarihi: new Date(),
      doktorNotu: istem.doktorNotu,
    };

    if (created.tip === 'Radyoloji') {
      this.radyolojiService.enqueueFromPoliklinik({
        hastaId,
        hastaAdi,
        hastaTcKimlik,
        muayeneId: istem.muayeneId,
        testAdi: created.testAdi,
        acilDurum: created.acilDurum,
        doktorId: activeUser.id,
        doktorAdi: activeUser.name,
        poliklinikAdi: activeUser.department || 'Dahiliye',
        doktorNotu: created.doktorNotu,
      });
    } else {
      this.labService.enqueueFromPoliklinik({
        istemId,
        hastaId,
        hastaAdi,
        hastaTcKimlik,
        muayeneId: istem.muayeneId,
        testAdi: created.testAdi,
        kategori: created.kategori,
        acilDurum: created.acilDurum,
        doktorAdi: activeUser.name,
        doktorNotu: created.doktorNotu,
      });
    }

    return of(created);
  }

  saveMuayene(muayene: Partial<Muayene>): Observable<Muayene> {
    const activeUser = this.authService.getCurrentUser();
    if (!activeUser || !this.authService.hasPermission('muayene:write')) {
      return throwError(() => new Error('Muayene kaydetmek için yetkili doktor oturumu zorunludur.'));
    }

    const hastaId = (muayene.hastaId || '').trim();
    if (!hastaId) {
      return throwError(() => new Error('Muayene kaydı için geçerli hasta ID zorunludur.'));
    }

    if (this.appMode.isServerMode()) {
      const taniStr = Array.isArray(muayene.tani) ? muayene.tani.join(', ') : String(muayene.tani || '');
      return this.api
        .post<{ id: string; randevuId?: string | null; hastaId: string; doktorId: string; tarih: string }>('/examinations', {
          hastaId,
          randevuId: muayene.randevuId || undefined,
          sikayet: muayene.sikayet || '',
          fizikMuayene: muayene.fizikMuayene || '',
          tani: taniStr,
          tedavi: muayene.tedavi || '',
          notlar: muayene.notlar || '',
        })
        .pipe(
          map((res) => ({
            id: res.id,
            randevuId: res.randevuId || '',
            hastaId: res.hastaId,
            doktorId: res.doktorId,
            tarih: new Date(res.tarih),
            sikayet: muayene.sikayet || '',
            fizikMuayene: muayene.fizikMuayene || '',
            tani: muayene.tani || [],
            tedavi: muayene.tedavi || '',
            ilaclar: muayene.ilaclar || [],
            istemler: muayene.istemler || [],
            kontrolTarihi: muayene.kontrolTarihi,
            notlar: muayene.notlar,
            durum: 'Tamamlandı' as const,
          }))
        );
    }

    const patient = this.hastaService.getSnapshot().find((h) => h.id === hastaId);
    if (!patient) {
      return throwError(() => new Error('Belirtilen hasta kaydı bulunamadı.'));
    }

    const muayeneId = generateSecureId('exm');
    const yeniMuayene: Muayene = {
      id: muayeneId,
      randevuId: muayene.randevuId || '',
      hastaId,
      doktorId: activeUser.id,
      tarih: new Date(),
      sikayet: muayene.sikayet || '',
      fizikMuayene: muayene.fizikMuayene || '',
      tani: muayene.tani || [],
      tedavi: muayene.tedavi || '',
      ilaclar: muayene.ilaclar || [],
      istemler: muayene.istemler || [],
      kontrolTarihi: muayene.kontrolTarihi,
      notlar: muayene.notlar,
      durum: 'Tamamlandı',
    };

    // Persist examination in centralized repository
    this.randevuService
      .muayeneKaydet({
        randevuId: yeniMuayene.randevuId,
        hastaId: patient.id,
        hastaTcKimlik: patient.tcKimlik,
        hastaAdi: patient.ad,
        hastaSoyadi: patient.soyad,
        doktorId: activeUser.id,
        doktorAdi: activeUser.name,
        poliklinikId: '1',
        poliklinikAdi: activeUser.department || 'Dahiliye',
        muayeneTarihi: yeniMuayene.tarih,
        sikayet: yeniMuayene.sikayet,
        fizikMuayene: yeniMuayene.fizikMuayene,
        tani: Array.isArray(yeniMuayene.tani) ? yeniMuayene.tani.join(', ') : String(yeniMuayene.tani || ''),
        tedavi: yeniMuayene.tedavi,
        notlar: yeniMuayene.notlar,
        durum: 'Tamamlandı',
      })
      .subscribe();

    if (yeniMuayene.randevuId) {
      this.randevuService.randevuGuncelle(yeniMuayene.randevuId, { durum: 'Tamamlandı' }).subscribe({
        error: () => {
          // Ignore if examination was created without a tracked appointment ID
        },
      });
    }

    this.faturalandirmaService.addBillableAction({
      referenceId: `muayene:${yeniMuayene.randevuId || yeniMuayene.id}`,
      hastaId: yeniMuayene.hastaId,
      hastaAdi: `${patient.ad} ${patient.soyad}`,
      hastaTcKimlik: patient.tcKimlik,
      hizmetAdi: 'Poliklinik Muayenesi',
      kategori: 'Muayene',
      tutar: 250,
    });

    return of(yeniMuayene);
  }

  updateRandevuDurum(randevuId: string, durum: string): Observable<boolean> {
    const mapped = durum === 'Başladı' ? 'Devam Ediyor' : durum;
    return this.randevuService
      .randevuGuncelle(randevuId, { durum: mapped as TakipRandevu['durum'] })
      .pipe(map(() => true));
  }

  private mapToMuayeneRandevu(r: TakipRandevu, oda = '101'): MuayeneRandevu {
    const docParts = (r.doktorAdi || 'Dr. Ahmet Yılmaz').split(' ');
    const mappedDurum: MuayeneRandevu['durum'] =
      r.durum === 'Devam Ediyor'
        ? 'Başladı'
        : r.durum === 'Tamamlandı'
          ? 'Tamamlandı'
          : r.durum === 'İptal'
            ? 'İptal'
            : 'Bekliyor';

    return {
      id: r.id,
      hastaId: r.hastaId,
      hasta: {
        ad: r.hastaAdi,
        soyad: r.hastaSoyadi,
        tcKimlik: r.hastaTcKimlik,
      },
      doktorId: r.doktorId,
      doktor: {
        ad: docParts.slice(0, -1).join(' ') || r.doktorAdi,
        soyad: docParts.slice(-1)[0] || '',
        uzmanlik: r.poliklinikAdi,
      },
      tarih: new Date(r.randevuTarihi),
      saat: r.randevuSaati,
      durum: mappedDurum,
      tip: (r.randevuTuru as MuayeneRandevu['tip']) || 'İlk Muayene',
      departman: r.poliklinikAdi,
      oda,
      createdAt: new Date(r.olusturmaTarihi),
    };
  }
}
