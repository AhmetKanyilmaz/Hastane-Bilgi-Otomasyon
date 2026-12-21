import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { HastaService } from '../features/hasta/hasta.service';
import { PoliklinikService } from './poliklinik.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { RadyolojiDurum } from '../models/radyoloji.model';

describe('PHASE 06.1 — Cross-Module Clinical Workflow Integration', () => {
  let authService: AuthService;
  let hastaService: HastaService;
  let poliklinikService: PoliklinikService;
  let labService: LabService;
  let radyolojiService: RadyolojiService;
  let faturaService: FaturalandirmaService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
    hastaService = TestBed.inject(HastaService);
    poliklinikService = TestBed.inject(PoliklinikService);
    labService = TestBed.inject(LabService);
    radyolojiService = TestBed.inject(RadyolojiService);
    faturaService = TestBed.inject(FaturalandirmaService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should execute full E2E flow: Hasta -> Randevu -> Muayene -> Istem -> Lab/Rad -> Onay -> Doktor Kontrol -> Fatura -> Tahsilat', (done) => {
    // 1. Hasta kaydı
    let createdHastaId = '';
    let createdHastaName = '';
    hastaService
      .hastaKaydet({
        tcKimlik: '55544433322',
        ad: 'Kemal',
        soyad: 'Sunal',
        dogumTarihi: new Date('1988-04-10'),
        cinsiyet: 'Erkek',
        telefon: '0535 555 44 33',
        adres: 'Moda, Kadıköy, İstanbul',
        kanGrubu: 'A+',
      })
      .subscribe((h) => {
        createdHastaId = h.id;
        createdHastaName = `${h.ad} ${h.soyad}`;
      });

    expect(createdHastaId).toBeTruthy();

    // 2. Randevu oluşturma + paylaşılan hasta kaynağından detay okuma
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    let randevuId = '';
    hastaService.getHastaById(createdHastaId).subscribe((h) => {
      expect(h).toBeTruthy();
      poliklinikService.createRandevuForHasta(h!, { saat: '11:30', tip: 'İlk Muayene' }).subscribe((r) => {
        randevuId = r.id;
      });
    });
    expect(randevuId).toBeTruthy();

    poliklinikService.getHastaDetay(createdHastaId).subscribe((detay) => {
      expect(detay?.tcKimlik).toBe('55544433322');
    });

    // 3. Doktor muayenesi (aktif oturum doktoru ile)
    poliklinikService
      .saveMuayene({
        randevuId,
        hastaId: createdHastaId,
        sikayet: 'Baş ağrısı',
        fizikMuayene: 'Normal',
        tani: ['Migren'],
        tedavi: 'İstirahat',
      })
      .subscribe((m) => {
        expect(m.doktorId).toBe('1');
      });

    // 4. Tetkik istemleri (Lab + Radyoloji) ve mükerrer istem engelleme
    poliklinikService
      .createIstem({
        hastaId: createdHastaId,
        hastaAdi: createdHastaName,
        hastaTcKimlik: '55544433322',
        tip: 'Laboratuvar',
        kategori: 'Hematoloji',
        testAdi: 'Tam Kan Sayımı',
        acilDurum: true,
      })
      .subscribe();

    // Aynı istem tekrar gönderilse bile mükerrer oluşmamalı
    poliklinikService
      .createIstem({
        hastaId: createdHastaId,
        hastaAdi: createdHastaName,
        hastaTcKimlik: '55544433322',
        tip: 'Laboratuvar',
        kategori: 'Hematoloji',
        testAdi: 'Tam Kan Sayımı',
      })
      .subscribe();

    poliklinikService
      .createIstem({
        hastaId: createdHastaId,
        hastaAdi: createdHastaName,
        hastaTcKimlik: '55544433322',
        tip: 'Radyoloji',
        kategori: 'Radyoloji',
        testAdi: 'Akciğer Grafisi',
      })
      .subscribe();

    let labIslemId = '';
    labService.getBekleyenIslemler().subscribe((list) => {
      const forPatient = list.filter((i) => i.hastaId === createdHastaId && i.testAdi === 'Tam Kan Sayımı');
      expect(forPatient.length).toBe(1);
      expect(forPatient[0].doktor).toBe('Dr. Ahmet Yılmaz');
      labIslemId = forPatient[0].id;
    });

    // 5. Laborant sonuç girer (henüz onaylanmadığı için doktor ekranında görünmemeli)
    authService.login({ email: 'ayse.kaya@hastane.com', password: '123456' }).subscribe();
    let sonucId = '';
    labService
      .saveSonuc(labIslemId, {
        sonuclar: [{ parametre: 'Hemoglobin', deger: 13.8, birim: 'g/dL', referansMin: 12, referansMax: 16, durum: 'Normal' }],
        doktorYorumu: 'Normal sınırlar',
      })
      .subscribe((s) => {
        sonucId = s.id;
        expect(s.laborant).toBe('Ayşe Kaya');
        expect(s.durum).toBe('Onay Bekliyor');
      });

    poliklinikService.getLabSonuclari(createdHastaId).subscribe((res) => {
      expect(res.length).toBe(0);
    });

    // 6. Laborant sonucu onaylar + Radyoloji teknisyeni çekimi tamamlar
    labService.onaylaServic(sonucId).subscribe((ok) => expect(ok).toBeTrue());

    authService.login({ email: 'caner.yildiz@hastane.com', password: '123456' }).subscribe();
    radyolojiService.getRadyolojiIstekleri().subscribe((istekler) => {
      const rad = istekler.find((r) => r.hastaId === createdHastaId && r.tetkikAdi === 'Akciğer Grafisi');
      expect(rad).toBeTruthy();

      // Rapor girilmeden onaylanamamalı
      radyolojiService.onaylaRapor(rad!.id).subscribe((blocked) => expect(blocked).toBeFalse());

      radyolojiService.saveRapor(rad!.id, { bulgular: 'Normal akciğer alanları', sonuc: 'Patoloji saptanmadı' }).subscribe((saved) => {
        expect(saved).toBeTrue();
      });

      radyolojiService.onaylaRapor(rad!.id).subscribe((ok) => {
        expect(ok).toBeTrue();

        // 7. Doktor kontrolü: onaylı lab + tamamlanan radyoloji sonucu görünür
        authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
        poliklinikService.getLabSonuclari(createdHastaId).subscribe((approved) => {
          expect(approved.length).toBe(2);
          expect(approved.some((a) => a.testAdi === 'Tam Kan Sayımı')).toBeTrue();
          expect(approved.some((a) => a.testAdi.includes('Akciğer Grafisi'))).toBeTrue();
        });

        // 8. Fatura & Tahsilat (Muayene + Lab + Radyoloji tek faturada, mükerrer yok)
        faturaService.getBekleyenFaturalar().subscribe((bekleyen) => {
          const patientFatura = bekleyen.find((f) => f.hastaId === createdHastaId);
          expect(patientFatura).toBeTruthy();
          expect(patientFatura!.items.length).toBe(3);

          // Mükerrer faturalandırma koruması
          const dup = faturaService.addBillableAction({
            referenceId: `lab:${sonucId}`,
            hastaId: createdHastaId,
            hizmetAdi: 'Tam Kan Sayımı',
            kategori: 'Test',
            tutar: 185,
          });
          expect(dup).toBeNull();
          expect(patientFatura!.items.length).toBe(3);

          // Tahsilat (hasta payı + sigorta payı = toplam; tahsilat kalan hasta payı kadar)
          const toplam = patientFatura!.toplamTutar;
          expect(Math.round((patientFatura!.sigorta.tutari + (patientFatura!.hastaPayi ?? 0)) * 100)).toBe(Math.round(toplam * 100));
          const kalan = patientFatura!.kalanTutar;
          faturaService.odemeAl(patientFatura!.id, kalan, 'Kart').subscribe((paid) => {
            expect(paid).toBeTrue();
            expect(patientFatura!.durum).toBe('Ödendi');
            expect(patientFatura!.kalanTutar).toBe(0);
            done();
          });
        });
      });
    });
  });

  it('should enforce role permissions on approval and isolate results per patient', () => {
    // Doktor rolü lab sonucu onaylayamaz
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();
    labService.onaylaServic('1').subscribe((ok) => {
      expect(ok).toBeFalse();
    });

    // Hasta izolasyonu: 1 numaralı hastanın onaylı HbA1c sonucu 2 numaralı hastaya sızmamalı
    poliklinikService.getLabSonuclari('1').subscribe((p1) => {
      expect(p1.some((s) => s.testAdi === 'HbA1c')).toBeTrue();
    });
    poliklinikService.getLabSonuclari('2').subscribe((p2) => {
      expect(p2.some((s) => s.testAdi === 'HbA1c')).toBeFalse();
    });
  });

  it('should allow legitimate repeat tests in different examinations and flow radiology report approval', (done) => {
    authService.login({ email: 'dr.ahmet@hastane.com', password: '123456' }).subscribe();

    // Aynı muayenede mükerrer engellenir, farklı muayenede (M-2) meşru tekrar kabul edilir
    poliklinikService
      .createIstem({ hastaId: '2', hastaAdi: 'Fatma Demir', muayeneId: 'M-1', tip: 'Laboratuvar', kategori: 'Biyokimya', testAdi: 'CRP' })
      .subscribe();
    poliklinikService
      .createIstem({ hastaId: '2', hastaAdi: 'Fatma Demir', muayeneId: 'M-1', tip: 'Laboratuvar', kategori: 'Biyokimya', testAdi: 'CRP' })
      .subscribe();
    poliklinikService
      .createIstem({ hastaId: '2', hastaAdi: 'Fatma Demir', muayeneId: 'M-2', tip: 'Laboratuvar', kategori: 'Biyokimya', testAdi: 'CRP' })
      .subscribe();

    labService.getBekleyenIslemler().subscribe((list) => {
      const crpCount = list.filter((i) => i.hastaId === '2' && i.testAdi === 'CRP').length;
      expect(crpCount).toBe(2);
    });

    // Radyoloji raporu yazma & onaylama akışı
    poliklinikService
      .createIstem({ hastaId: '2', hastaAdi: 'Fatma Demir', muayeneId: 'M-2', tip: 'Radyoloji', kategori: 'Radyoloji', testAdi: 'Tomografi' })
      .subscribe();

    authService.login({ email: 'caner.yildiz@hastane.com', password: '123456' }).subscribe();
    radyolojiService.getRadyolojiIstekleri().subscribe((istekler) => {
      const rad = istekler.find((r) => r.hastaId === '2' && r.tetkikAdi === 'Tomografi');
      expect(rad).toBeTruthy();

      radyolojiService.saveRapor(rad!.id, { bulgular: 'Normal toraks', sonuc: 'Patoloji saptanmadı' }).subscribe((saved) => {
        expect(saved).toBeTrue();
        radyolojiService.onaylaRapor(rad!.id).subscribe((approved) => {
          expect(approved).toBeTrue();
          poliklinikService.getLabSonuclari('2').subscribe((res) => {
            const radResult = res.find((r) => r.testAdi.includes('Tomografi'));
            expect(radResult?.sonuclar?.['Sonuç']).toBe('Patoloji saptanmadı');
            done();
          });
        });
      });
    });
  });
});
