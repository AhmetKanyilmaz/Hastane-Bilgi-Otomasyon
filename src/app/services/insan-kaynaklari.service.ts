import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

export interface Personel {
  id: string;
  tcKimlik: string;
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

@Injectable({
  providedIn: 'root',
})
export class InsanKaynaklariService {
  getPersoneller(): Observable<Personel[]> {
    return of([
      {
        id: '1',
        tcKimlik: '12345678901',
        ad: 'Dr. Mehmet',
        soyad: 'Yılmaz',
        telefon: '0532 111 1111',
        email: 'mehmet.yilmaz@hastane.com',
        dogumTarihi: new Date('1980-05-15'),
        cinsiyet: 'Erkek',
        adres: 'İstanbul',
        pozisyon: 'Doktor',
        departman: 'Poliklinik',
        maas: 25000,
        iseBaslamaTarihi: new Date('2020-01-15'),
        durum: 'Aktif',
        sicilNo: 'HB001',
        unvan: 'Uzman Doktor',
        deneyimYili: 15,
      },
      {
        id: '2',
        tcKimlik: '12345678902',
        ad: 'Hemşire Ayşe',
        soyad: 'Kaya',
        telefon: '0532 111 1112',
        email: 'ayse.kaya@hastane.com',
        dogumTarihi: new Date('1985-08-20'),
        cinsiyet: 'Kadın',
        adres: 'Ankara',
        pozisyon: 'Hemşire',
        departman: 'Poliklinik',
        maas: 12000,
        iseBaslamaTarihi: new Date('2019-03-10'),
        durum: 'Aktif',
        sicilNo: 'HB002',
        unvan: 'Başhemşire',
        deneyimYili: 10,
      },
      {
        id: '3',
        tcKimlik: '12345678903',
        ad: 'Teknisyen Ali',
        soyad: 'Öz',
        telefon: '0532 111 1113',
        email: 'ali.oz@hastane.com',
        dogumTarihi: new Date('1990-12-05'),
        cinsiyet: 'Erkek',
        adres: 'İzmir',
        pozisyon: 'Teknisyen',
        departman: 'Laboratuvar',
        maas: 8000,
        iseBaslamaTarihi: new Date('2021-06-01'),
        durum: 'Aktif',
        sicilNo: 'HB003',
        unvan: 'Kıdemli Teknisyen',
        deneyimYili: 5,
      },
    ]);
  }

  getIzinTalepleri(): Observable<IzinTalebi[]> {
    return of([
      {
        id: '1',
        personelId: '1',
        personelAdi: 'Dr. Mehmet Yılmaz',
        izinTipi: 'Yıllık İzin',
        baslangicTarihi: new Date('2025-08-01'),
        bitisTarihi: new Date('2025-08-15'),
        gun: 14,
        aciklama: 'Yaz tatili',
        durum: 'Bekliyor',
        talepTarihi: new Date(),
      },
      {
        id: '2',
        personelId: '2',
        personelAdi: 'Hemşire Ayşe Kaya',
        izinTipi: 'Hastalık İzni',
        baslangicTarihi: new Date('2025-07-20'),
        bitisTarihi: new Date('2025-07-22'),
        gun: 3,
        aciklama: 'Grip',
        durum: 'Onaylandı',
        talepTarihi: new Date('2025-07-19'),
      },
    ]);
  }

  getVardiyaPlanlari(): Observable<VardiyaPlani[]> {
    return of([
      {
        id: '1',
        personelId: '1',
        personelAdi: 'Dr. Mehmet Yılmaz',
        tarih: new Date('2025-07-18'),
        vardiya: 'Gündüz',
        baslangicSaati: '08:00',
        bitisSaati: '16:00',
      },
      {
        id: '2',
        personelId: '2',
        personelAdi: 'Hemşire Ayşe Kaya',
        tarih: new Date('2025-07-18'),
        vardiya: 'Gece',
        baslangicSaati: '20:00',
        bitisSaati: '08:00',
      },
    ]);
  }
}
