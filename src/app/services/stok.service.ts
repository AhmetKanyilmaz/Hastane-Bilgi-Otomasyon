import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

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

@Injectable({
  providedIn: 'root',
})
export class StokService {
  getTedarikciler(): Observable<Tedarikci[]> {
    return of([
      {
        id: '1',
        kod: 'TED001',
        unvan: 'Medikal Tedarik A.Ş.',
        yetkiliKisi: 'Ahmet Kaya',
        telefon: '0212 555 1111',
        email: 'info@medikaltedarik.com',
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
        email: 'info@saglikmalzeme.com',
        adres: 'Ankara',
        vergiNo: '0987654321',
        durum: 'Aktif',
      },
    ]);
  }

  getStokKalemleri(): Observable<StokKalemi[]> {
    return of([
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
        sonKullanmaTarihi: new Date('2026-12-31'),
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
        birimFiyat: 45.0,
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
    ]);
  }

  getStokHareketleri(): Observable<StokHareketi[]> {
    return of([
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
        kullanici: 'Stok Sorumlusu',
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
        kullanici: 'Eczane Sorumlusu',
        aciklama: 'Poliklinik çıkışı',
        belgeNo: 'CIK001',
      },
    ]);
  }

  getTalepFormlari(): Observable<TalepFormu[]> {
    return of([
      {
        id: '1',
        departman: 'Poliklinik',
        talepEden: 'Dr. Ayşe Yılmaz',
        talepTarihi: new Date('2025-07-16'),
        aciklama: 'Acil malzeme talebi',
        durum: 'Bekliyor',
        kalemleri: [
          { stokKalemiId: '2', stokKalemiAdi: 'Steril Eldiven', talipMiktari: 10, birim: 'Kutu', aciklama: 'Muayene için' },
        ],
      },
    ]);
  }
}
