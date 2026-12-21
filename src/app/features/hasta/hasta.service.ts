import { Injectable, inject } from '@angular/core';
import { Observable, of, BehaviorSubject, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Hasta } from '../../models/hasta.model';
import { DemoRepositoryService } from '../../core/data/demo-repository.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import { ApiClientService } from '../../core/runtime/api-client.service';
import { ApiPatientDto, mapApiPatientToHasta } from '../../core/api/hbys-dto.mapper';
import { generateSecureId, maskTcKimlik, toIstanbulIsoDate } from '../../core/utils/format-tr.util';

const DEMO_PATIENTS_KEY = 'patients';

@Injectable({
  providedIn: 'root',
})
export class HastaService {
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private hastalar: Hasta[] = [];
  private hastalarSubject = new BehaviorSubject<Hasta[]>([]);
  public hastalar$ = this.hastalarSubject.asObservable();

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

  private buildInitialPatients(): Hasta[] {
    return [
      {
        id: '1',
        tcKimlik: '10000000146',
        tcKimlikNo: '10000000146',
        ad: 'Ahmet',
        soyad: 'Yılmaz',
        dogumTarihi: new Date('1985-05-15'),
        cinsiyet: 'Erkek',
        telefon: '0532 555 01 01',
        email: 'ahmet.yilmaz@ornek.test',
        adres: 'Çankaya, Ankara',
        kanGrubu: 'A+',
        tcNo: '10000000146',
        kayitTarihi: new Date('2024-01-15'),
        sonGuncelleme: new Date('2025-12-15'),
        aktif: true,
        alerjiler: ['Penisilin'],
        kronikHastaliklar: ['Hipertansiyon'],
        notlar: 'Sentetik demo hasta kaydı',
        acilKisi: { ad: 'Zeynep Yılmaz', telefon: '0532 555 01 99', yakinlik: 'Eş' },
        sigorta: { tip: 'SGK' },
        sigortaBilgileri: { sigortaTuru: 'SGK', sigortaNo: 'SGK-SYN-001', aktif: true },
      },
      {
        id: '2',
        tcKimlik: '20000000238',
        tcKimlikNo: '20000000238',
        ad: 'Fatma',
        soyad: 'Demir',
        dogumTarihi: new Date('1990-08-22'),
        cinsiyet: 'Kadın',
        telefon: '0533 555 01 02',
        email: 'fatma.demir@ornek.test',
        adres: 'Kadıköy, İstanbul',
        kanGrubu: 'B+',
        tcNo: '20000000238',
        kayitTarihi: new Date('2024-03-20'),
        sonGuncelleme: new Date('2025-11-10'),
        aktif: true,
        alerjiler: [],
        kronikHastaliklar: [],
        notlar: 'Sentetik demo hasta kaydı',
        acilKisi: { ad: 'Meryem Demir', telefon: '0533 555 01 98', yakinlik: 'Anne' },
        sigorta: { tip: 'Özel', sirketAdi: 'Örnek Sağlık Sigorta' },
        sigortaBilgileri: { sigortaTuru: 'Özel Sigorta', sigortaNo: 'OZL-SYN-002', aktif: true },
      },
      {
        id: '3',
        tcKimlik: '30000000320',
        tcKimlikNo: '30000000320',
        ad: 'Mehmet',
        soyad: 'Kaya',
        dogumTarihi: new Date('1975-12-05'),
        cinsiyet: 'Erkek',
        telefon: '0534 555 01 03',
        email: 'mehmet.kaya@ornek.test',
        adres: 'Karşıyaka, İzmir',
        kanGrubu: 'O+',
        tcNo: '30000000320',
        kayitTarihi: new Date('2024-11-08'),
        sonGuncelleme: new Date('2025-12-01'),
        aktif: true,
        alerjiler: ['Polen'],
        kronikHastaliklar: ['Diyabet'],
        notlar: 'Sentetik demo hasta kaydı',
        acilKisi: { ad: 'Hatice Kaya', telefon: '0534 555 01 97', yakinlik: 'Eş' },
        sigorta: { tip: 'SGK' },
        sigortaBilgileri: { sigortaTuru: 'SGK', sigortaNo: 'SGK-SYN-003', aktif: true },
      },
      {
        id: '4',
        tcKimlik: '40000000412',
        tcKimlikNo: '40000000412',
        ad: 'Deniz',
        soyad: 'Öztürk',
        dogumTarihi: new Date('1995-03-18'),
        cinsiyet: 'Kadın',
        telefon: '0535 555 01 04',
        email: 'deniz.ozturk@hastane.com',
        adres: 'Nilüfer, Bursa',
        kanGrubu: 'AB+',
        tcNo: '40000000412',
        kayitTarihi: new Date('2025-01-12'),
        sonGuncelleme: new Date('2025-12-12'),
        aktif: true,
        alerjiler: [],
        kronikHastaliklar: [],
        notlar: 'Hasta portalı demo hesabı ile ilişkili sentetik kayıt',
        acilKisi: { ad: 'Osman Öztürk', telefon: '0535 555 01 96', yakinlik: 'Baba' },
        sigorta: { tip: 'Yok' },
        sigortaBilgileri: { sigortaTuru: 'Yok', sigortaNo: '', aktif: false },
      },
    ];
  }

  private hydrate(): void {
    this.hastalar = this.demoRepo.read<Hasta[]>(DEMO_PATIENTS_KEY, () => this.buildInitialPatients());
    this.hastalarSubject.next([...this.hastalar]);
  }

  private persist(): void {
    this.demoRepo.write(DEMO_PATIENTS_KEY, this.hastalar);
    this.hastalarSubject.next([...this.hastalar]);
  }

  getTumHastalar(): Observable<Hasta[]> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiPatientDto[]>('/patients').pipe(
        map((rows) => rows.map(mapApiPatientToHasta)),
        tap((mapped) => {
          this.hastalar = mapped;
          this.hastalarSubject.next([...mapped]);
        })
      );
    }
    return of([...this.hastalar]);
  }

  getSnapshot(): Hasta[] {
    return [...this.hastalar];
  }

  getHastaById(id: string): Observable<Hasta | undefined> {
    if (this.appMode.isServerMode()) {
      return this.api.get<ApiPatientDto>(`/patients/${encodeURIComponent(id)}`).pipe(
        map((dto) => mapApiPatientToHasta(dto)),
        tap((mapped) => {
          const idx = this.hastalar.findIndex((h) => h.id === mapped.id);
          if (idx >= 0) this.hastalar[idx] = mapped;
          else this.hastalar.unshift(mapped);
          this.hastalarSubject.next([...this.hastalar]);
        })
      );
    }
    return of(this.hastalar.find((h) => h.id === id));
  }

  getHastaByTcNo(tcNo: string): Observable<Hasta | undefined> {
    const clean = (tcNo || '').trim();
    if (this.appMode.isServerMode()) {
      return this.getTumHastalar().pipe(
        map((list) => list.find((h) => h.tcKimlik === clean || h.tcKimlikNo === clean))
      );
    }
    return of(this.hastalar.find((h) => h.tcKimlik === clean || h.tcKimlikNo === clean));
  }

  maskTc(tc?: string): string {
    return maskTcKimlik(tc);
  }

  aramaYap(aranacakMetin: string): Observable<Hasta[]> {
    const arananKelime = aranacakMetin.toLowerCase().trim();
    if (this.appMode.isServerMode()) {
      const qs = arananKelime ? `?q=${encodeURIComponent(arananKelime)}` : '';
      return this.api.get<ApiPatientDto[]>(`/patients${qs}`).pipe(
        map((rows) => rows.map(mapApiPatientToHasta))
      );
    }
    if (!arananKelime) {
      return of([...this.hastalar]);
    }
    const filtered = this.hastalar.filter(
      (hasta) =>
        hasta.ad.toLowerCase().includes(arananKelime) ||
        hasta.soyad.toLowerCase().includes(arananKelime) ||
        hasta.tcKimlik.includes(arananKelime) ||
        (hasta.telefon && hasta.telefon.includes(arananKelime)) ||
        (hasta.email && hasta.email.toLowerCase().includes(arananKelime))
    );
    return of(filtered);
  }

  hastaKaydet(hasta: Partial<Hasta>): Observable<Hasta> {
    const tc = (hasta.tcKimlik || hasta.tcKimlikNo || '').trim();
    const ad = (hasta.ad || '').trim();
    const soyad = (hasta.soyad || '').trim();

    if (!tc || !/^\d{11}$/.test(tc)) {
      return throwError(() => new Error('Geçerli 11 haneli TC Kimlik numarası zorunludur.'));
    }
    if (!ad || !soyad) {
      return throwError(() => new Error('Hasta adı ve soyadı zorunludur.'));
    }

    const sigortaTip: 'SGK' | 'Özel' | 'Yok' =
      hasta.sigorta?.tip ||
      (hasta.sigortaBilgileri?.sigortaTuru?.includes('Özel')
        ? 'Özel'
        : hasta.sigortaBilgileri?.sigortaTuru === 'Yok'
          ? 'Yok'
          : 'SGK');

    if (this.appMode.isServerMode()) {
      const payload = {
        tcKimlik: tc,
        ad,
        soyad,
        dogumTarihi: hasta.dogumTarihi ? toIstanbulIsoDate(hasta.dogumTarihi) : '1990-01-01',
        cinsiyet: hasta.cinsiyet || 'Erkek',
        telefon: (hasta.telefon || '').trim(),
        email: (hasta.email || '').trim(),
        adres: hasta.adres || '',
        kanGrubu: hasta.kanGrubu || '',
        alerjiler: hasta.alerjiler || [],
        kronikHastaliklar: hasta.kronikHastaliklar || [],
        notlar: hasta.notlar || '',
        acilKisi: hasta.acilKisi,
        sigorta: { tip: sigortaTip, sirketAdi: hasta.sigorta?.sirketAdi },
      };
      return this.api.post<ApiPatientDto>('/patients', payload).pipe(
        map(mapApiPatientToHasta),
        tap((created) => {
          this.hastalar = [created, ...this.hastalar.filter((h) => h.id !== created.id)];
          this.hastalarSubject.next([...this.hastalar]);
        })
      );
    }

    if (this.hastalar.some((h) => h.tcKimlik === tc)) {
      return throwError(() => new Error('Bu TC Kimlik numarası ile kayıtlı hasta zaten mevcuttur.'));
    }

    const yeniHasta: Hasta = {
      id: generateSecureId('pat'),
      tcKimlik: tc,
      tcKimlikNo: tc,
      tcNo: tc,
      ad,
      soyad,
      dogumTarihi: hasta.dogumTarihi ? new Date(hasta.dogumTarihi) : new Date('1990-01-01'),
      cinsiyet: hasta.cinsiyet || 'Erkek',
      telefon: (hasta.telefon || '').trim(),
      email: (hasta.email || '').trim(),
      adres: hasta.adres || '',
      kanGrubu: hasta.kanGrubu || '',
      alerjiler: hasta.alerjiler || [],
      kronikHastaliklar: hasta.kronikHastaliklar || [],
      kayitTarihi: new Date(),
      sonGuncelleme: new Date(),
      aktif: true,
      notlar: hasta.notlar || '',
      acilKisi: hasta.acilKisi || { ad: '', telefon: '', yakinlik: '' },
      sigorta: { tip: sigortaTip, sirketAdi: hasta.sigorta?.sirketAdi },
      sigortaBilgileri: hasta.sigortaBilgileri || {
        sigortaTuru: sigortaTip === 'Özel' ? 'Özel Sigorta' : sigortaTip,
        sigortaNo: '',
        aktif: sigortaTip !== 'Yok',
      },
    };

    this.hastalar.unshift(yeniHasta);
    this.persist();
    return of(yeniHasta);
  }

  hastaGuncelle(id: string, guncellenmisHasta: Partial<Hasta>): Observable<Hasta | null> {
    if (this.appMode.isServerMode()) {
      const payload: Record<string, unknown> = { ...guncellenmisHasta };
      if (guncellenmisHasta.dogumTarihi) {
        payload['dogumTarihi'] = toIstanbulIsoDate(guncellenmisHasta.dogumTarihi);
      }
      return this.api.patch<ApiPatientDto>(`/patients/${encodeURIComponent(id)}`, payload).pipe(
        map(mapApiPatientToHasta),
        tap((updated) => {
          const idx = this.hastalar.findIndex((h) => h.id === id);
          if (idx >= 0) this.hastalar[idx] = updated;
          else this.hastalar.unshift(updated);
          this.hastalarSubject.next([...this.hastalar]);
        })
      );
    }

    const index = this.hastalar.findIndex((h) => h.id === id);
    if (index === -1) {
      return of(null);
    }

    const nextTc = (guncellenmisHasta.tcKimlik || guncellenmisHasta.tcKimlikNo || this.hastalar[index].tcKimlik).trim();
    if (this.hastalar.some((h) => h.id !== id && h.tcKimlik === nextTc)) {
      return throwError(() => new Error('Bu TC Kimlik numarası başka bir hastaya aittir.'));
    }

    this.hastalar[index] = {
      ...this.hastalar[index],
      ...guncellenmisHasta,
      tcKimlik: nextTc,
      tcKimlikNo: nextTc,
      tcNo: nextTc,
      sonGuncelleme: new Date(),
    };

    this.persist();
    return of(this.hastalar[index]);
  }

  hastaDurumDegistir(id: string, aktif: boolean): Observable<boolean> {
    if (this.appMode.isServerMode()) {
      return this.api.patch<ApiPatientDto>(`/patients/${encodeURIComponent(id)}`, { aktif }).pipe(
        tap((dto) => {
          const mapped = mapApiPatientToHasta(dto);
          const idx = this.hastalar.findIndex((h) => h.id === id);
          if (idx >= 0) this.hastalar[idx] = mapped;
          this.hastalarSubject.next([...this.hastalar]);
        }),
        map(() => true)
      );
    }

    const index = this.hastalar.findIndex((h) => h.id === id);
    if (index === -1) return of(false);
    this.hastalar[index] = {
      ...this.hastalar[index],
      aktif,
      sonGuncelleme: new Date(),
    };
    this.persist();
    return of(true);
  }

  hastaSil(id: string): Observable<boolean> {
    return this.hastaDurumDegistir(id, false);
  }

  tcKimlikNoKontrol(tcNo: string): boolean {
    if (!/^[1-9]\d{10}$/.test(tcNo)) return false;
    const tc = tcNo.split('').map(Number);
    const odds = tc[0] + tc[2] + tc[4] + tc[6] + tc[8];
    const evens = tc[1] + tc[3] + tc[5] + tc[7];
    const check1 = ((odds * 7 - evens) % 10 + 10) % 10;
    const check2 = (odds + evens + tc[9]) % 10;
    return tc[9] === check1 && tc[10] === check2;
  }

  getHastaIstatistikleri(): Observable<{
    toplamHasta: number;
    aktifHasta: number;
    erkekHasta: number;
    kadinHasta: number;
    buAyKayitlar: number;
    kanGrubuDagilimi: Record<string, number>;
    yasDagilimi: Record<string, number>;
  }> {
    const toplamHasta = this.hastalar.length;
    const aktifHasta = this.hastalar.filter((h) => h.aktif !== false).length;
    const erkekHasta = this.hastalar.filter((h) => h.cinsiyet === 'Erkek').length;
    const kadinHasta = this.hastalar.filter((h) => h.cinsiyet === 'Kadın').length;

    const bugun = new Date();
    const buAyKayitlar = this.hastalar.filter((h) => {
      if (!h.kayitTarihi) return false;
      const kayitTarihi = new Date(h.kayitTarihi);
      return kayitTarihi.getMonth() === bugun.getMonth() && kayitTarihi.getFullYear() === bugun.getFullYear();
    }).length;

    return of({
      toplamHasta,
      aktifHasta,
      erkekHasta,
      kadinHasta,
      buAyKayitlar,
      kanGrubuDagilimi: this.getKanGrubuDagilimi(),
      yasDagilimi: this.getYasDagilimi(),
    });
  }

  private getKanGrubuDagilimi(): Record<string, number> {
    return this.hastalar.reduce((acc, hasta) => {
      if (hasta.kanGrubu) {
        acc[hasta.kanGrubu] = (acc[hasta.kanGrubu] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
  }

  private getYasDagilimi(): Record<string, number> {
    const bugun = new Date();
    const yasDagilimi: Record<string, number> = {
      '0-18': 0,
      '19-35': 0,
      '36-50': 0,
      '51-65': 0,
      '65+': 0,
    };

    this.hastalar.forEach((hasta) => {
      const birth = new Date(hasta.dogumTarihi);
      const yas = bugun.getFullYear() - birth.getFullYear();
      if (yas <= 18) yasDagilimi['0-18']++;
      else if (yas <= 35) yasDagilimi['19-35']++;
      else if (yas <= 50) yasDagilimi['36-50']++;
      else if (yas <= 65) yasDagilimi['51-65']++;
      else yasDagilimi['65+']++;
    });

    return yasDagilimi;
  }
}
