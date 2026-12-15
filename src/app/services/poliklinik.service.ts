import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { Doktor, Poliklinik, POLIKLINIKLER, Gun, RandevuSlot, YeniRandevu, RandevuOncelik } from '../models/poliklinik.model';
import { Randevu as MuayeneRandevu, Muayene, Istem } from '../models/muayene.model';
import { Hasta } from '../models/hasta.model';
import { HastaService } from '../features/hasta/hasta.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class PoliklinikService {

  // Mock doktor verileri
  private doktorlar: Doktor[] = [
    // Dahiliye
    {
      id: 1, ad: 'Ahmet', soyad: 'Kaya', unvan: 'Prof. Dr.', tcKimlik: '12345678901',
      telefon: '0532 111 1111', email: 'ahmet.kaya@hastane.com', poliklinikId: 1,
      poliklinikAdi: 'Dahiliye (İç Hastalıkları)', uzmanlikAlani: 'İç Hastalıkları',
      deneyimYil: 15, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'İstanbul Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2000 },
        { tip: 'Uzmanlik', universite: 'İstanbul Üniversitesi', bolum: 'İç Hastalıkları', yil: 2005 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true }
      ]
    },
    {
      id: 2, ad: 'Fatma', soyad: 'Demir', unvan: 'Doç. Dr.', tcKimlik: '12345678902',
      telefon: '0532 111 1112', email: 'fatma.demir@hastane.com', poliklinikId: 1,
      poliklinikAdi: 'Dahiliye (İç Hastalıkları)', uzmanlikAlani: 'Endokrinoloji',
      deneyimYil: 12, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Hacettepe Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2003 },
        { tip: 'Uzmanlik', universite: 'Hacettepe Üniversitesi', bolum: 'İç Hastalıkları', yil: 2008 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.SALI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '08:00', bitis: '16:00', aktif: true }
      ]
    },
    // Kardiyoloji
    {
      id: 3, ad: 'Mehmet', soyad: 'Özkan', unvan: 'Prof. Dr.', tcKimlik: '12345678903',
      telefon: '0532 111 1113', email: 'mehmet.ozkan@hastane.com', poliklinikId: 2,
      poliklinikAdi: 'Kardiyoloji (Kalp ve Damar Hastalıkları)', uzmanlikAlani: 'Kardiyoloji',
      deneyimYil: 18, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Ankara Üniversitesi', bolum: 'Tıp Fakültesi', yil: 1998 },
        { tip: 'Uzmanlik', universite: 'Ankara Üniversitesi', bolum: 'Kardiyoloji', yil: 2003 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true }
      ]
    },
    {
      id: 4, ad: 'Zeynep', soyad: 'Aydın', unvan: 'Uzm. Dr.', tcKimlik: '12345678904',
      telefon: '0532 111 1114', email: 'zeynep.aydin@hastane.com', poliklinikId: 2,
      poliklinikAdi: 'Kardiyoloji (Kalp ve Damar Hastalıkları)', uzmanlikAlani: 'Elektrofizyoloji',
      deneyimYil: 8, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Ege Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2008 },
        { tip: 'Uzmanlik', universite: 'Ege Üniversitesi', bolum: 'Kardiyoloji', yil: 2013 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.SALI, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '10:00', bitis: '18:00', aktif: true }
      ]
    },
    // Gastroenteroloji
    {
      id: 5, ad: 'Ali', soyad: 'Şen', unvan: 'Doç. Dr.', tcKimlik: '12345678905',
      telefon: '0532 111 1115', email: 'ali.sen@hastane.com', poliklinikId: 3,
      poliklinikAdi: 'Gastroenteroloji (Sindirim Sistemi Hastalıkları)', uzmanlikAlani: 'Gastroenteroloji',
      deneyimYil: 10, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Marmara Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2005 },
        { tip: 'Uzmanlik', universite: 'Marmara Üniversitesi', bolum: 'Gastroenteroloji', yil: 2010 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.SALI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '08:00', bitis: '16:00', aktif: true }
      ]
    },
    // Kadın Hastalıkları
    {
      id: 6, ad: 'Ayşe', soyad: 'Yılmaz', unvan: 'Prof. Dr.', tcKimlik: '12345678906',
      telefon: '0532 111 1116', email: 'ayse.yilmaz@hastane.com', poliklinikId: 4,
      poliklinikAdi: 'Kadın Hastalıkları ve Doğum', uzmanlikAlani: 'Kadın Doğum',
      deneyimYil: 20, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'İstanbul Üniversitesi', bolum: 'Tıp Fakültesi', yil: 1995 },
        { tip: 'Uzmanlik', universite: 'İstanbul Üniversitesi', bolum: 'Kadın Hastalıkları ve Doğum', yil: 2000 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true }
      ]
    },
    // Pediatri
    {
      id: 7, ad: 'Hasan', soyad: 'Çelik', unvan: 'Doç. Dr.', tcKimlik: '12345678907',
      telefon: '0532 111 1117', email: 'hasan.celik@hastane.com', poliklinikId: 5,
      poliklinikAdi: 'Çocuk Sağlığı ve Hastalıkları (Pediatri)', uzmanlikAlani: 'Çocuk Sağlığı',
      deneyimYil: 14, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Hacettepe Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2002 },
        { tip: 'Uzmanlik', universite: 'Hacettepe Üniversitesi', bolum: 'Çocuk Sağlığı ve Hastalıkları', yil: 2007 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.SALI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '08:00', bitis: '16:00', aktif: true }
      ]
    },
    // KBB
    {
      id: 8, ad: 'Elif', soyad: 'Arslan', unvan: 'Uzm. Dr.', tcKimlik: '12345678908',
      telefon: '0532 111 1118', email: 'elif.arslan@hastane.com', poliklinikId: 6,
      poliklinikAdi: 'Kulak Burun Boğaz (KBB)', uzmanlikAlani: 'Kulak Burun Boğaz',
      deneyimYil: 9, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Gazi Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2006 },
        { tip: 'Uzmanlik', universite: 'Gazi Üniversitesi', bolum: 'Kulak Burun Boğaz', yil: 2011 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.SALI, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '09:00', bitis: '17:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '09:00', bitis: '17:00', aktif: true }
      ]
    },
    // Göz Hastalıkları
    {
      id: 9, ad: 'Murat', soyad: 'Öztürk', unvan: 'Prof. Dr.', tcKimlik: '12345678909',
      telefon: '0532 111 1119', email: 'murat.ozturk@hastane.com', poliklinikId: 7,
      poliklinikAdi: 'Göz Hastalıkları (Oftalmoloji)', uzmanlikAlani: 'Oftalmoloji',
      deneyimYil: 16, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Cerrahpaşa Üniversitesi', bolum: 'Tıp Fakültesi', yil: 1999 },
        { tip: 'Uzmanlik', universite: 'Cerrahpaşa Üniversitesi', bolum: 'Göz Hastalıkları', yil: 2004 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.SALI, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '10:00', bitis: '18:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '10:00', bitis: '18:00', aktif: true }
      ]
    },
    // Ortopedi
    {
      id: 10, ad: 'Canan', soyad: 'Kılıç', unvan: 'Doç. Dr.', tcKimlik: '12345678910',
      telefon: '0532 111 1120', email: 'canan.kilic@hastane.com', poliklinikId: 8,
      poliklinikAdi: 'Ortopedi ve Travmatoloji', uzmanlikAlani: 'Ortopedi',
      deneyimYil: 11, aktif: true,
      diploma: [
        { tip: 'Lisans', universite: 'Ankara Üniversitesi', bolum: 'Tıp Fakültesi', yil: 2004 },
        { tip: 'Uzmanlik', universite: 'Ankara Üniversitesi', bolum: 'Ortopedi ve Travmatoloji', yil: 2009 }
      ],
      calismaSaatleri: [
        { gun: Gun.PAZARTESI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.SALI, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CARSAMBA, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.PERSEMBE, baslangic: '08:00', bitis: '16:00', aktif: true },
        { gun: Gun.CUMA, baslangic: '08:00', bitis: '16:00', aktif: true }
      ]
    }
  ];

  private mockHastalar: Hasta[] = [
    {
      id: '1',
      tcKimlik: '12345678901',
      ad: 'Ahmet',
      soyad: 'Yılmaz',
      dogumTarihi: new Date('1985-03-15'),
      cinsiyet: 'Erkek',
      telefon: '0532 123 45 67',
      email: 'ahmet.yilmaz@email.com',
      sigorta: { tip: 'SGK' },
      kanGrubu: 'A+',
      alerjiler: ['Penisilin'],
      kronikHastaliklar: ['Hipertansiyon'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: '2',
      tcKimlik: '98765432109',
      ad: 'Fatma',
      soyad: 'Demir',
      dogumTarihi: new Date('1990-07-22'),
      cinsiyet: 'Kadın',
      telefon: '0533 987 65 43',
      email: 'fatma.demir@email.com',
      sigorta: { tip: 'Özel', sirketAdi: 'Acıbadem Sigorta' },
      kanGrubu: 'B+',
      alerjiler: [],
      kronikHastaliklar: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: '3',
      tcKimlik: '11223344556',
      ad: 'Mehmet',
      soyad: 'Kaya',
      dogumTarihi: new Date('1975-12-03'),
      cinsiyet: 'Erkek',
      telefon: '0534 111 22 33',
      email: 'mehmet.kaya@email.com',
      sigorta: { tip: 'SGK' },
      kanGrubu: 'O+',
      alerjiler: ['Polen'],
      kronikHastaliklar: ['Diyabet'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  private mockRandevular: MuayeneRandevu[] = [
    {
      id: '1',
      hastaId: '1',
      hasta: { ad: 'Ahmet', soyad: 'Yılmaz', tcKimlik: '12345678901', telefon: '0532 123 45 67' },
      doktorId: '1',
      doktor: { ad: 'Dr. Mehmet', soyad: 'Özkan', uzmanlik: 'İç Hastalıkları' },
      tarih: new Date(),
      saat: '09:00',
      durum: 'Bekliyor',
      tip: 'Kontrol',
      departman: 'Dahiliye',
      oda: '101',
      createdAt: new Date(),
    },
    {
      id: '2',
      hastaId: '2',
      hasta: { ad: 'Fatma', soyad: 'Demir', tcKimlik: '98765432109', telefon: '0533 987 65 43' },
      doktorId: '1',
      doktor: { ad: 'Dr. Mehmet', soyad: 'Özkan', uzmanlik: 'İç Hastalıkları' },
      tarih: new Date(),
      saat: '09:30',
      durum: 'Bekliyor',
      tip: 'İlk Muayene',
      departman: 'Dahiliye',
      oda: '101',
      createdAt: new Date(),
    },
    {
      id: '3',
      hastaId: '3',
      hasta: { ad: 'Mehmet', soyad: 'Kaya', tcKimlik: '11223344556', telefon: '0534 111 22 33' },
      doktorId: '1',
      doktor: { ad: 'Dr. Mehmet', soyad: 'Özkan', uzmanlik: 'İç Hastalıkları' },
      tarih: new Date(),
      saat: '10:00',
      durum: 'Tamamlandı',
      tip: 'Kontrol',
      departman: 'Dahiliye',
      oda: '101',
      createdAt: new Date(),
    },
  ];

  private selectedPatientSubject = new BehaviorSubject<Hasta | null>(null);
  public selectedPatient$ = this.selectedPatientSubject.asObservable();
  private readonly hastaService = inject(HastaService);
  private readonly labService = inject(LabService);
  private readonly radyolojiService = inject(RadyolojiService);
  private readonly faturalandirmaService = inject(FaturalandirmaService);
  private readonly authService = inject(AuthService);

  constructor() { }

  getPoliklinikler(): Observable<Poliklinik[]> {
    return of(POLIKLINIKLER).pipe(delay(300));
  }

  getPoliklinikById(id: number): Observable<Poliklinik | undefined> {
    const poliklinik = POLIKLINIKLER.find(p => p.id === id);
    return of(poliklinik).pipe(delay(200));
  }

  getDoktorlar(): Observable<Doktor[]> {
    return of(this.doktorlar).pipe(delay(300));
  }

  getDoktorlarByPoliklinik(poliklinikId: number): Observable<Doktor[]> {
    const doktorlar = this.doktorlar.filter(d => d.poliklinikId === poliklinikId && d.aktif);
    return of(doktorlar).pipe(delay(300));
  }

  getDoktorById(id: number): Observable<Doktor | undefined> {
    const doktor = this.doktorlar.find(d => d.id === id);
    return of(doktor).pipe(delay(200));
  }

  doktorAra(arama: string): Observable<Doktor[]> {
    const aramaTerimi = arama.toLowerCase();
    const bulunanDoktorlar = this.doktorlar.filter(d => 
      (d.ad + ' ' + d.soyad).toLowerCase().includes(aramaTerimi) ||
      d.uzmanlikAlani.toLowerCase().includes(aramaTerimi) ||
      d.poliklinikAdi.toLowerCase().includes(aramaTerimi)
    );
    return of(bulunanDoktorlar).pipe(delay(400));
  }

  // Randevu slot'ları oluştur
  getMusaitRandevuSlotlari(doktorId: number, tarih: Date): Observable<RandevuSlot[]> {
    const doktor = this.doktorlar.find(d => d.id === doktorId);
    if (!doktor) {
      return of([]);
    }

    const gunAdi = this.getGunAdi(tarih);
    const calismaSaati = doktor.calismaSaatleri.find(cs => cs.gun === gunAdi && cs.aktif);
    
    if (!calismaSaati) {
      return of([]);
    }

    const slotlar: RandevuSlot[] = [];
    const baslangic = calismaSaati.baslangic;
    const bitis = calismaSaati.bitis;
    
    // 30 dakikalık slotlar oluştur
    let currentTime = this.timeToMinutes(baslangic);
    const endTime = this.timeToMinutes(bitis);
    
    while (currentTime < endTime) {
      const saat = this.minutesToTime(currentTime);
      slotlar.push({
        tarih: tarih,
        saat: saat,
        doktorId: doktor.id,
        doktorAdi: `${doktor.unvan} ${doktor.ad} ${doktor.soyad}`,
        poliklinikId: doktor.poliklinikId,
        poliklinikAdi: doktor.poliklinikAdi,
        musait: Math.random() > 0.3 // %70 müsait
      });
      currentTime += 30; // 30 dakika ekle
    }

    return of(slotlar).pipe(delay(400));
  }

  randevuAl(randevu: YeniRandevu): Observable<boolean> {
    // Mock randevu alma işlemi
    console.log('Yeni randevu:', randevu);
    return of(true).pipe(delay(500));
  }

  // Yardımcı metodlar
  private getGunAdi(tarih: Date): Gun {
    const gunlar = [Gun.PAZAR, Gun.PAZARTESI, Gun.SALI, Gun.CARSAMBA, Gun.PERSEMBE, Gun.CUMA, Gun.CUMARTESI];
    return gunlar[tarih.getDay()];
  }

  private timeToMinutes(time: string): number {
    const [saat, dakika] = time.split(':').map(Number);
    return saat * 60 + dakika;
  }

  private minutesToTime(minutes: number): string {
    const saat = Math.floor(minutes / 60);
    const dakika = minutes % 60;
    return `${saat.toString().padStart(2, '0')}:${dakika.toString().padStart(2, '0')}`;
  }

  getBugununRandevulari(): Observable<MuayeneRandevu[]> {
    return of(this.mockRandevular);
  }

  createRandevuForHasta(
    hasta: Hasta,
    options: { saat: string; tip?: string; departman?: string; oda?: string }
  ): Observable<MuayeneRandevu> {
    const activeUser = this.authService.getCurrentUser();
    const docNameParts = (activeUser?.name || 'Dr. Ahmet Yılmaz').split(' ');
    const yeniRandevu: MuayeneRandevu = {
      id: `rnd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      hastaId: hasta.id,
      hasta: {
        ad: hasta.ad,
        soyad: hasta.soyad,
        tcKimlik: hasta.tcKimlik,
        telefon: hasta.telefon,
      },
      doktorId: activeUser?.id || '1',
      doktor: {
        ad: docNameParts.slice(0, -1).join(' ') || 'Dr. Ahmet',
        soyad: docNameParts.slice(-1)[0] || 'Yılmaz',
        uzmanlik: activeUser?.specialization || 'İç Hastalıkları',
      },
      tarih: new Date(),
      saat: options.saat,
      durum: 'Bekliyor',
      tip: (options.tip as any) || 'İlk Muayene',
      departman: options.departman || activeUser?.department || 'Dahiliye',
      oda: options.oda || '101',
      createdAt: new Date(),
    };
    this.mockRandevular.unshift(yeniRandevu);
    return of(yeniRandevu);
  }

  getHastaDetay(hastaId: string): Observable<Hasta | null> {
    let found: Hasta | undefined;
    this.hastaService.getHastaById(hastaId).subscribe((h) => (found = h));
    if (found) {
      return of(found);
    }
    const fallback = this.mockHastalar.find((h) => h.id === hastaId);
    return of(fallback || null);
  }

  selectPatient(hasta: Hasta): void {
    this.selectedPatientSubject.next(hasta);
  }

  getMuayeneTarihi(_hastaId: string): Observable<any[]> {
    return of([
      {
        id: '1',
        tarih: new Date('2024-01-15'),
        doktor: 'Dr. Mehmet Özkan',
        tani: 'Hipertansiyon kontrolü',
        tedavi: 'İlaç tedavisi devam',
        notlar: 'Hasta genel durumu iyi',
      },
      {
        id: '2',
        tarih: new Date('2023-12-10'),
        doktor: 'Dr. Mehmet Özkan',
        tani: 'Rutin kontrol',
        tedavi: 'Diyet önerileri',
        notlar: 'Kan basıncı normal seviyede',
      },
    ]);
  }

  getLabSonuclari(hastaId: string): Observable<any[]> {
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
    const doktorId = activeUser?.id || '1';
    const doktorAdi = activeUser?.name || 'Dr. Ahmet Yılmaz';
    const selectedHasta = this.selectedPatientSubject.value;
    const hastaId = istem.hastaId || selectedHasta?.id || '1';
    const hastaAdi =
      istem.hastaAdi ||
      (selectedHasta ? `${selectedHasta.ad} ${selectedHasta.soyad}` : 'Ahmet Yılmaz');
    const hastaTcKimlik = istem.hastaTcKimlik || selectedHasta?.tcKimlik;
    const istemId = `IST-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const created: Istem = {
      id: istemId,
      tip: istem.tip || 'Laboratuvar',
      kategori: istem.kategori || '',
      testAdi: istem.testAdi || '',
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
        doktorId,
        doktorAdi,
        poliklinikAdi: activeUser?.department || 'Dahiliye',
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
        doktorAdi,
        doktorNotu: created.doktorNotu,
      });
    }

    return of(created);
  }

  saveMuayene(muayene: Partial<Muayene>): Observable<Muayene> {
    const activeUser = this.authService.getCurrentUser();
    const muayeneId = `muayene-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const yeniMuayene: Muayene = {
      id: muayeneId,
      randevuId: muayene.randevuId || '',
      hastaId: muayene.hastaId || '',
      doktorId: activeUser?.id || '1',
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

    if (yeniMuayene.hastaId) {
      this.faturalandirmaService.addBillableAction({
        referenceId: `muayene:${yeniMuayene.randevuId || yeniMuayene.id}`,
        hastaId: yeniMuayene.hastaId,
        hizmetAdi: 'Poliklinik Muayenesi',
        kategori: 'Muayene',
        tutar: 250,
      });
    }

    return of(yeniMuayene);
  }

  updateRandevuDurum(randevuId: string, durum: string): Observable<boolean> {
    const randevu = this.mockRandevular.find((r) => r.id === randevuId);
    if (randevu) {
      randevu.durum = durum as any;
      return of(true);
    }
    return of(false);
  }
}
