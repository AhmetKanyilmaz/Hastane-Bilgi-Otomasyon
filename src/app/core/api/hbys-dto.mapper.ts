import { Hasta } from '../../models/hasta.model';
import { Randevu, Muayene } from '../../models/randevu.model';
import { LabIslem, LabSonuc } from '../../models/laboratuvar.model';
import {
  RadyolojiDurum,
  RadyolojiIstek,
  RadyolojiOncelik,
  RadyolojiTetkikTuru,
} from '../../models/radyoloji.model';
import { Fatura, FaturaItem, OdemeKaydi } from '../../models/fatura.model';
import {
  StokHareketi,
  StokKalemi,
  TalepFormu,
  Tedarikci,
} from '../../services/stok.service';
import {
  IzinTalebi,
  Personel,
  VardiyaPlani,
} from '../../services/insan-kaynaklari.service';

export interface ApiPatientDto {
  id: string;
  tcKimlik?: string;
  tcKimlikMasked?: string;
  ad: string;
  soyad: string;
  dogumTarihi: string;
  cinsiyet: 'Erkek' | 'Kadın';
  telefon: string;
  email?: string;
  adres?: string;
  kanGrubu?: string;
  alerjiler?: string[];
  kronikHastaliklar?: string[];
  sigorta?: { tip: 'SGK' | 'Özel' | 'Yok'; sirketAdi?: string };
  acilKisi?: { ad: string; telefon: string; yakinlik: string };
  notlar?: string;
  aktif: boolean;
  kayitTarihi: string;
  sonGuncelleme: string;
}

export interface ApiAppointmentDto {
  id: string;
  hastaId: string;
  hastaAdi: string;
  hastaTcMasked?: string;
  doktorId: string;
  doktorAdi: string;
  poliklinikId?: string;
  departmanId?: string;
  poliklinikAdi?: string;
  departmanAdi?: string;
  randevuTarihi?: string;
  tarih?: string;
  randevuSaati?: string;
  saat?: string;
  durum: Randevu['durum'];
  randevuTuru?: Randevu['randevuTuru'];
  tip?: Randevu['randevuTuru'];
  oncelik?: Randevu['oncelik'];
  sikayet?: string;
  notlar?: string;
  iptalNedeni?: string;
  olusturmaTarihi?: string;
}

export interface ApiExaminationDto {
  id: string;
  randevuId?: string | null;
  hastaId: string;
  doktorId: string;
  doktorAdi: string;
  poliklinikId?: string;
  poliklinikAdi?: string;
  tarih: string;
  sikayet: string;
  fizikMuayene: string;
  tani: string;
  tedavi: string;
  notlar: string;
  durum: 'Devam Ediyor' | 'Tamamlandı';
}

export interface ApiLabOrderDto {
  id: string;
  hastaId: string;
  hastaAdi: string;
  hastaTcMasked?: string;
  muayeneId?: string | null;
  testAdi: string;
  kategori: string;
  departman: string;
  oncelik: 'Normal' | 'Acil';
  durum: string;
  barkod?: string | null;
  istenmeTarihi: string;
  resultId?: string | null;
  resultStatus?: string | null;
  laborant?: string | null;
  doktorYorumu?: string | null;
  sonuclar?: LabSonuc['sonuclar'];
}

export interface ApiRadiologyOrderDto {
  id: string;
  hastaId: string;
  hastaAdi: string;
  hastaTcMasked?: string;
  muayeneId?: string | null;
  doktorId?: string;
  doktorAdi?: string;
  departman?: string;
  tetkikAdi: string;
  kategori: string;
  oncelik: string;
  durum: string;
  istenmeTarihi: string;
  rapor?: {
    id: string;
    bulgular: string;
    sonuc: string;
    oneriler?: string | null;
    durum: 'Taslak' | 'Onaylandı';
    raporlayan: string;
    onaylayan?: string | null;
    onayTarihi?: string | null;
    raporTarihi?: string;
  } | null;
}

export interface ApiInvoiceDto {
  id: string;
  faturaNo: string;
  hastaId: string;
  hasta: { ad: string; soyad: string; tcKimlikMasked: string };
  tarih: string;
  durum: string;
  toplamKurus: number;
  sigortaTipi: 'SGK' | 'Özel' | 'Yok';
  sigortaOrani: number;
  sigortaPayiKurus: number;
  hastaPayiKurus: number;
  odenenKurus: number;
  kalanKurus: number;
  items: Array<{
    id: string;
    referenceId?: string | null;
    kod: string;
    ad: string;
    kategori: FaturaItem['kategori'];
    miktar: number;
    birimFiyatKurus: number;
    toplamKurus: number;
  }>;
  odemeler: Array<{
    id: string;
    tutarKurus: number;
    yontem: OdemeKaydi['odemeTipi'];
    tarih: string;
    kullanici: string;
  }>;
}

export interface ApiStockItemDto {
  id: string;
  kod: string;
  ad: string;
  kategori: string;
  marka?: string;
  model?: string;
  birim: string;
  stokMiktari: number;
  minStokSeviyesi: number;
  maxStokSeviyesi: number;
  birimFiyatKurus: number;
  toplamDegerKurus: number;
  sonKullanmaTarihi?: string | null;
  tedarikci?: string;
  rafNo?: string;
  aciklama?: string;
  durum: 'Aktif' | 'Pasif' | 'Kritik';
  kayitTarihi?: string;
}

export interface ApiStockMovementDto {
  id: string;
  stokKalemiId: string;
  stokKalemiAdi: string;
  hareketTipi: 'Giriş' | 'Çıkış' | 'Transfer' | 'Sayım';
  miktar: number;
  oncekiMiktar: number;
  yeniMiktar: number;
  birimFiyatKurus: number;
  toplamTutarKurus: number;
  tarih: string;
  kullanici: string;
  aciklama?: string;
  belgeNo?: string | null;
}

export interface ApiSupplierDto {
  id: string;
  kod: string;
  unvan: string;
  yetkiliKisi?: string;
  telefon?: string;
  email?: string;
  adres?: string;
  vergiNo?: string;
  durum: 'Aktif' | 'Pasif';
}

export interface ApiStockRequestDto {
  id: string;
  departman: string;
  talepEden: string;
  talepTarihi: string;
  aciklama?: string;
  durum: TalepFormu['durum'];
  onaylayanKisi?: string | null;
  onayTarihi?: string | null;
  kalemleri: TalepFormu['kalemleri'];
}

export interface ApiEmployeeDto {
  id: string;
  sicilNo: string;
  ad: string;
  soyad: string;
  telefon?: string;
  email: string;
  dogumTarihi?: string | null;
  cinsiyet?: string;
  adres?: string;
  pozisyon: string;
  departman: string;
  maasKurus: number;
  iseBaslamaTarihi?: string | null;
  durum: 'Aktif' | 'İzinli' | 'Pasif';
  unvan?: string;
  deneyimYili?: number;
}

export interface ApiLeaveDto {
  id: string;
  personelId: string;
  personelAdi: string;
  izinTipi: string;
  baslangicTarihi: string;
  bitisTarihi: string;
  gun: number;
  aciklama?: string;
  durum: 'Bekliyor' | 'Onaylandı' | 'Reddedildi';
  talepTarihi: string;
}

export interface ApiShiftDto {
  id: string;
  personelId: string;
  personelAdi: string;
  tarih: string;
  vardiya: 'Gündüz' | 'Gece' | 'Nöbet';
  baslangicSaati: string;
  bitisSaati: string;
}

export function kurusToTry(kurus: number | undefined | null): number {
  if (typeof kurus !== 'number' || !Number.isFinite(kurus)) return 0;
  return Math.round(kurus) / 100;
}

export function safeDate(value: string | Date | undefined | null, fallback = new Date()): Date {
  if (!value) return fallback;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

export function mapApiPatientToHasta(dto: ApiPatientDto): Hasta {
  const tc = dto.tcKimlik || dto.tcKimlikMasked || '***********';
  const sigTip: 'SGK' | 'Özel' | 'Yok' = dto.sigorta?.tip || 'Yok';
  return {
    id: dto.id,
    tcKimlik: tc,
    tcKimlikNo: tc,
    tcNo: tc,
    ad: dto.ad,
    soyad: dto.soyad,
    dogumTarihi: safeDate(dto.dogumTarihi, new Date('1990-01-01')),
    cinsiyet: dto.cinsiyet || 'Erkek',
    telefon: dto.telefon || '',
    email: dto.email || '',
    adres: dto.adres || '',
    kanGrubu: dto.kanGrubu || '',
    alerjiler: dto.alerjiler ?? [],
    kronikHastaliklar: dto.kronikHastaliklar ?? [],
    notlar: dto.notlar ?? '',
    aktif: dto.aktif !== false,
    kayitTarihi: safeDate(dto.kayitTarihi),
    sonGuncelleme: safeDate(dto.sonGuncelleme),
    acilKisi: dto.acilKisi ?? { ad: '', telefon: '', yakinlik: '' },
    sigorta: { tip: sigTip, sirketAdi: dto.sigorta?.sirketAdi },
    sigortaBilgileri: {
      sigortaTuru: sigTip === 'Özel' ? 'Özel Sigorta' : sigTip,
      sigortaNo: '',
      aktif: sigTip !== 'Yok',
    },
  };
}

export function mapApiAppointmentToRandevu(dto: ApiAppointmentDto): Randevu {
  const parts = (dto.hastaAdi || '').trim().split(/\s+/);
  const hastaAdi = parts[0] || '';
  const hastaSoyadi = parts.slice(1).join(' ');
  return {
    id: dto.id,
    hastaId: dto.hastaId,
    hastaTcKimlik: dto.hastaTcMasked || '***********',
    hastaAdi,
    hastaSoyadi,
    doktorId: dto.doktorId,
    doktorAdi: dto.doktorAdi,
    poliklinikId: dto.departmanId || dto.poliklinikId || '1',
    poliklinikAdi: dto.departmanAdi || dto.poliklinikAdi || 'Poliklinik',
    randevuTarihi: safeDate(dto.tarih || dto.randevuTarihi),
    randevuSaati: dto.saat || dto.randevuSaati || '',
    durum: dto.durum,
    randevuTuru: dto.tip || dto.randevuTuru || 'İlk Muayene',
    oncelik: dto.oncelik || 'Normal',
    sikayet: dto.sikayet,
    notlar: dto.iptalNedeni ? `${dto.notlar || ''} İptal nedeni: ${dto.iptalNedeni}`.trim() : dto.notlar,
    olusturmaTarihi: safeDate(dto.olusturmaTarihi),
    telefonRandevu: false,
    onlineRandevu: false,
  };
}

export function mapApiExaminationToMuayene(dto: ApiExaminationDto): Muayene {
  const dt = safeDate(dto.tarih);
  return {
    id: dto.id,
    randevuId: dto.randevuId || '',
    hastaId: dto.hastaId,
    hastaTcKimlik: '',
    hastaAdi: '',
    hastaSoyadi: '',
    doktorId: dto.doktorId,
    doktorAdi: dto.doktorAdi,
    poliklinikId: dto.poliklinikId || '',
    poliklinikAdi: dto.poliklinikAdi || 'Poliklinik',
    muayeneTarihi: dt,
    muayeneSaati: dt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    sikayet: dto.sikayet || '',
    fizikMuayene: dto.fizikMuayene || '',
    tani: dto.tani || '',
    tedavi: dto.tedavi || '',
    notlar: dto.notlar || '',
    receteler: [],
    tahliller: [],
    durum: dto.durum,
    olusturmaTarihi: dt,
  };
}

export function mapApiLabOrderToLabIslem(dto: ApiLabOrderDto): LabIslem & { resultId?: string | null } {
  const parts = (dto.hastaAdi || '').trim().split(/\s+/);
  const durumMap: Record<string, LabIslem['durum']> = {
    Bekliyor: 'Bekliyor',
    'Örnek Alındı': 'Örnek Alındı',
    İşlemde: 'İşlemde',
    'Sonuç Girildi': 'Tamamlandı',
    Tamamlandı: 'Tamamlandı',
    Onaylandı: 'Onaylandı',
  };
  return {
    id: dto.id,
    istemId: dto.id,
    hastaId: dto.hastaId,
    hasta: {
      ad: parts[0] || 'Hasta',
      soyad: parts.slice(1).join(' '),
      tcKimlik: dto.hastaTcMasked || '***********',
      yas: 0,
      cinsiyet: 'Belirtilmedi',
    },
    testAdi: dto.testAdi,
    kategori: dto.kategori || 'Biyokimya',
    istenmeTarihi: safeDate(dto.istenmeTarihi),
    doktor: dto.departman || 'Poliklinik',
    departman: dto.departman || 'Poliklinik',
    durum: durumMap[dto.durum] || 'Bekliyor',
    oncelik: dto.oncelik === 'Acil' ? 'Acil' : 'Normal',
    ornekTipi: 'Kan',
    barkod: dto.barkod || '',
    notlar: dto.doktorYorumu || '',
    resultId: dto.resultId ?? null,
  };
}

export function mapApiLabOrderToLabSonuc(dto: ApiLabOrderDto): LabSonuc | null {
  if (!dto.resultId) return null;
  return {
    id: dto.resultId,
    istemId: dto.id,
    hastaId: dto.hastaId,
    testAdi: dto.testAdi,
    kategori: dto.kategori || 'Biyokimya',
    ornekTarihi: safeDate(dto.istenmeTarihi),
    sonucTarihi: safeDate(dto.istenmeTarihi),
    sonuclar: Array.isArray(dto.sonuclar) ? dto.sonuclar : [],
    doktorYorumu: dto.doktorYorumu || '',
    laborantId: '',
    laborant: dto.laborant || '',
    durum: dto.resultStatus === 'Onaylandı' ? 'Onaylandı' : 'Onay Bekliyor',
    kritikDegerler: [],
    referansAraligi: '',
  };
}

export function mapApiRadOrderToRadyolojiIstek(dto: ApiRadiologyOrderDto): RadyolojiIstek {
  const lower = (dto.tetkikAdi || '').toLowerCase();
  const tetkikTuru = lower.includes('bt') || lower.includes('tomografi')
    ? RadyolojiTetkikTuru.BT
    : lower.includes('mr')
      ? RadyolojiTetkikTuru.MR
      : lower.includes('usg') || lower.includes('ultrason')
        ? RadyolojiTetkikTuru.ULTRASON
        : RadyolojiTetkikTuru.DIREKT_GRAFI;

  const durumValues = Object.values(RadyolojiDurum) as string[];
  const durum = durumValues.includes(dto.durum)
    ? (dto.durum as RadyolojiDurum)
    : RadyolojiDurum.ISTEK_VERILDI;

  const dt = safeDate(dto.istenmeTarihi);
  return {
    id: dto.id,
    hastaId: dto.hastaId,
    hastaAdi: dto.hastaAdi,
    hastaTcKimlik: dto.hastaTcMasked || '***********',
    doktorId: dto.doktorId || '',
    doktorAdi: dto.doktorAdi || '',
    poliklinikAdi: dto.departman || 'Radyoloji',
    istekTarihi: dt,
    istekSaati: dt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    tetkikTuru,
    tetkikAdi: dto.tetkikAdi,
    klinikBilgi: '',
    onTani: '',
    oncelik: dto.oncelik === 'Acil' ? RadyolojiOncelik.ACIL : RadyolojiOncelik.NORMAL,
    durum,
    maliyet: 220,
    odemeDurum: 'Bekliyor',
    rapor: dto.rapor
      ? {
          id: dto.rapor.id,
          istekId: dto.id,
          raporTarihi: safeDate(dto.rapor.raporTarihi || dto.rapor.onayTarihi || dto.istenmeTarihi),
          raporlayanDoktorId: '',
          raporlayanDoktor: dto.rapor.raporlayan || '',
          bulgu: dto.rapor.bulgular || '',
          sonuc: dto.rapor.sonuc || '',
          oneri: dto.rapor.oneriler || undefined,
          kritikBulgu: false,
          acilDurum: dto.oncelik === 'Acil',
          onayDurum: dto.rapor.durum === 'Onaylandı' ? 'Onaylandı' : 'Taslak',
          onayTarihi: dto.rapor.onayTarihi ? safeDate(dto.rapor.onayTarihi) : undefined,
        }
      : undefined,
  };
}

export function mapApiInvoiceToFatura(dto: ApiInvoiceDto): Fatura {
  const normalizedDurum: Fatura['durum'] =
    dto.durum === 'Ödendi'
      ? 'Ödendi'
      : dto.durum === 'Kısmen Ödendi'
        ? 'Kısmen Ödendi'
        : dto.durum === 'İptal'
          ? 'İptal'
          : 'Bekliyor';

  const odemeler: OdemeKaydi[] = (dto.odemeler ?? []).map((p) => ({
    id: p.id,
    tutar: kurusToTry(p.tutarKurus),
    tutarKurus: p.tutarKurus,
    odemeTipi: p.yontem,
    tarih: safeDate(p.tarih),
    kullanici: p.kullanici,
  }));

  return {
    id: dto.id,
    faturaNo: dto.faturaNo,
    hastaId: dto.hastaId,
    hasta: {
      ad: dto.hasta.ad,
      soyad: dto.hasta.soyad,
      tcKimlik: dto.hasta.tcKimlikMasked,
    },
    tarih: safeDate(dto.tarih),
    durum: normalizedDurum,
    items: (dto.items ?? []).map((it) => ({
      id: it.id,
      referenceId: it.referenceId ?? undefined,
      kod: it.kod,
      ad: it.ad,
      kategori: it.kategori,
      miktar: it.miktar,
      birimFiyat: kurusToTry(it.birimFiyatKurus),
      toplam: kurusToTry(it.toplamKurus),
    })),
    toplamTutar: kurusToTry(dto.toplamKurus),
    odenentTutar: kurusToTry(dto.odenenKurus),
    kalanTutar: kurusToTry(dto.kalanKurus),
    hastaPayi: kurusToTry(dto.hastaPayiKurus),
    sigorta: {
      tip: dto.sigortaTipi || 'Yok',
      orani: dto.sigortaOrani ?? 0,
      tutari: kurusToTry(dto.sigortaPayiKurus),
    },
    odemeTipi: odemeler[0]?.odemeTipi,
    odemeler,
  };
}

export function mapApiStockItemToStokKalemi(dto: ApiStockItemDto): StokKalemi {
  return {
    id: dto.id,
    kod: dto.kod,
    ad: dto.ad,
    kategori: dto.kategori,
    marka: dto.marka || '',
    model: dto.model || '',
    birim: dto.birim,
    stokMiktari: dto.stokMiktari,
    minStokSeviyesi: dto.minStokSeviyesi,
    maxStokSeviyesi: dto.maxStokSeviyesi,
    birimFiyat: kurusToTry(dto.birimFiyatKurus),
    toplamDeger: kurusToTry(dto.toplamDegerKurus),
    sonKullanmaTarihi: dto.sonKullanmaTarihi ? safeDate(dto.sonKullanmaTarihi) : undefined,
    tedarikci: dto.tedarikci || '',
    rafNo: dto.rafNo || '',
    aciklama: dto.aciklama || '',
    durum: dto.durum,
    kayitTarihi: safeDate(dto.kayitTarihi),
  };
}

export function mapApiStockMovementToStokHareketi(dto: ApiStockMovementDto): StokHareketi {
  return {
    id: dto.id,
    stokKalemiId: dto.stokKalemiId,
    stokKalemiAdi: dto.stokKalemiAdi,
    hareketTipi: dto.hareketTipi,
    miktar: dto.miktar,
    oncekiMiktar: dto.oncekiMiktar,
    yeniMiktar: dto.yeniMiktar,
    birimFiyat: kurusToTry(dto.birimFiyatKurus),
    toplamTutar: kurusToTry(dto.toplamTutarKurus),
    tarih: safeDate(dto.tarih),
    kullanici: dto.kullanici,
    aciklama: dto.aciklama || '',
    belgeNo: dto.belgeNo ?? undefined,
  };
}

export function mapApiSupplierToTedarikci(dto: ApiSupplierDto): Tedarikci {
  return {
    id: dto.id,
    kod: dto.kod,
    unvan: dto.unvan,
    yetkiliKisi: dto.yetkiliKisi || '',
    telefon: dto.telefon || '',
    email: dto.email || '',
    adres: dto.adres || '',
    vergiNo: dto.vergiNo || '',
    durum: dto.durum,
  };
}

export function mapApiStockRequestToTalepFormu(dto: ApiStockRequestDto): TalepFormu {
  return {
    id: dto.id,
    departman: dto.departman,
    talepEden: dto.talepEden,
    talepTarihi: safeDate(dto.talepTarihi),
    aciklama: dto.aciklama || '',
    durum: dto.durum,
    onaylayanKisi: dto.onaylayanKisi ?? undefined,
    onayTarihi: dto.onayTarihi ? safeDate(dto.onayTarihi) : undefined,
    kalemleri: dto.kalemleri ?? [],
  };
}

export function mapApiEmployeeToPersonel(dto: ApiEmployeeDto): Personel {
  return {
    id: dto.id,
    sicilNo: dto.sicilNo,
    ad: dto.ad,
    soyad: dto.soyad,
    telefon: dto.telefon || '',
    email: dto.email,
    dogumTarihi: safeDate(dto.dogumTarihi, new Date('1990-01-01')),
    cinsiyet: dto.cinsiyet || 'Belirtilmedi',
    adres: dto.adres || '',
    pozisyon: dto.pozisyon,
    departman: dto.departman,
    maas: kurusToTry(dto.maasKurus),
    iseBaslamaTarihi: safeDate(dto.iseBaslamaTarihi),
    durum: dto.durum,
    unvan: dto.unvan || '',
    deneyimYili: dto.deneyimYili ?? 0,
  };
}

export function mapApiLeaveToIzinTalebi(dto: ApiLeaveDto): IzinTalebi {
  return {
    id: dto.id,
    personelId: dto.personelId,
    personelAdi: dto.personelAdi,
    izinTipi: dto.izinTipi,
    baslangicTarihi: safeDate(dto.baslangicTarihi),
    bitisTarihi: safeDate(dto.bitisTarihi),
    gun: dto.gun,
    aciklama: dto.aciklama || '',
    durum: dto.durum,
    talepTarihi: safeDate(dto.talepTarihi),
  };
}

export function mapApiShiftToVardiyaPlani(dto: ApiShiftDto): VardiyaPlani {
  return {
    id: dto.id,
    personelId: dto.personelId,
    personelAdi: dto.personelAdi,
    tarih: safeDate(dto.tarih),
    vardiya: dto.vardiya,
    baslangicSaati: dto.baslangicSaati,
    bitisSaati: dto.bitisSaati,
  };
}
