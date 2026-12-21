import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of } from 'rxjs';
import { AuthService } from './auth.service';
import { HastaService } from '../features/hasta/hasta.service';
import { RandevuService } from '../features/poliklinik/randevu.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { InsanKaynaklariService, Personel, VardiyaPlani } from './insan-kaynaklari.service';
import { StokHareketi, StokKalemi, StokService } from './stok.service';
import { Hasta } from '../models/hasta.model';
import { Randevu } from '../models/randevu.model';
import { LabIslem } from '../models/laboratuvar.model';
import { RadyolojiDurum, RadyolojiIstek } from '../models/radyoloji.model';
import { Fatura } from '../models/fatura.model';

export type RaporDomain = 'klinik' | 'mali' | 'ik' | 'stok';
export type RaporTabKey = 'hastaRandevu' | 'poliklinik' | 'labRadyoloji' | 'mali' | 'ik' | 'stok';

export interface RaporFilter {
  startDate?: Date | null;
  endDate?: Date | null;
  departman?: string;
}

export interface PoliklinikPerfRow {
  poliklinik: string;
  toplamRandevu: number;
  tamamlanan: number;
  bekleyen: number;
  iptal: number;
  tamamlanmaOrani: number;
}

export interface TetkikOzetRow {
  tip: 'Laboratuvar' | 'Radyoloji';
  kodVeyaAd: string;
  departman: string;
  tarih: Date;
  durum: string;
  onayli: boolean;
}

export interface RaporSnapshot {
  authorizedDomains: RaporDomain[];
  availableDepartments: string[];
  hastaRandevu: {
    toplamHasta: number;
    aktifHasta: number;
    toplamRandevu: number;
    tamamlananRandevu: number;
    bekleyenRandevu: number;
    trendLabels: string[];
    trendValues: number[];
    hastalar: Hasta[];
    randevular: Randevu[];
  } | null;
  poliklinik: {
    rows: PoliklinikPerfRow[];
    chartLabels: string[];
    toplamSeries: number[];
    tamamlananSeries: number[];
  } | null;
  labRadyoloji: {
    toplamLab: number;
    onayliLab: number;
    toplamRadyoloji: number;
    onayliRadyoloji: number;
    chartLabels: string[];
    bekleyenSeries: number[];
    tamamlananSeries: number[];
    rows: TetkikOzetRow[];
  } | null;
  mali: {
    toplamFaturaTutari: number;
    tahsilEdilenTutar: number;
    bekleyenTutar: number;
    sgkPayiTutari: number;
    faturaSayisi: number;
    odenenSayisi: number;
    trendLabels: string[];
    tahsilatSeries: number[];
    toplamSeries: number[];
    faturalar: Fatura[];
  } | null;
  ik: {
    toplamPersonel: number;
    aktifPersonel: number;
    izinliPersonel: number;
    toplamVardiya: number;
    departmanLabels: string[];
    departmanCounts: number[];
    personeller: Personel[];
    vardiyalar: VardiyaPlani[];
  } | null;
  stok: {
    toplamKalem: number;
    kritikKalem: number;
    toplamStokDegeri: number;
    hareketSayisi: number;
    kategoriLabels: string[];
    kategoriDegerSeries: number[];
    kritikKalemler: StokKalemi[];
    hareketler: StokHareketi[];
  } | null;
}

export interface CsvExportResult {
  ok: boolean;
  filename?: string;
  csv?: string;
  error?: string;
}

export const TAB_DOMAIN_MAP: Record<RaporTabKey, RaporDomain> = {
  hastaRandevu: 'klinik',
  poliklinik: 'klinik',
  labRadyoloji: 'klinik',
  mali: 'mali',
  ik: 'ik',
  stok: 'stok',
};

@Injectable({
  providedIn: 'root',
})
export class RaporlamaService {
  private readonly authService = inject(AuthService);
  private readonly hastaService = inject(HastaService);
  private readonly randevuService = inject(RandevuService);
  private readonly labService = inject(LabService);
  private readonly radyolojiService = inject(RadyolojiService);
  private readonly faturaService = inject(FaturalandirmaService);
  private readonly ikService = inject(InsanKaynaklariService);
  private readonly stokService = inject(StokService);

  canViewDomain(domain: RaporDomain): boolean {
    if (!this.authService.hasPermission('rapor:view')) return false;
    switch (domain) {
      case 'klinik':
        return (
          this.authService.hasPermission('hasta:read') ||
          this.authService.hasPermission('muayene:write') ||
          this.authService.hasPermission('istem:create') ||
          this.authService.hasPermission('lab:process') ||
          this.authService.hasPermission('radyoloji:process')
        );
      case 'mali':
        return this.authService.hasPermission('fatura:manage');
      case 'ik':
        return this.authService.hasPermission('ik:manage');
      case 'stok':
        return this.authService.hasPermission('stok:manage');
    }
  }

  canExportDomain(domain: RaporDomain): boolean {
    return this.authService.hasPermission('rapor:export') && this.canViewDomain(domain);
  }

  getAuthorizedDomains(): RaporDomain[] {
    const domains: RaporDomain[] = ['klinik', 'mali', 'ik', 'stok'];
    return domains.filter((d) => this.canViewDomain(d));
  }

  /**
   * Fetches ONLY authorized module sources (never loads unauthorized raw records)
   * and scopes availableDepartments strictly to authorized domains.
   */
  getSnapshot(filter: RaporFilter = {}): Observable<RaporSnapshot> {
    const authorizedDomains = this.getAuthorizedDomains();
    const canKlinik = authorizedDomains.includes('klinik');
    const canMali = authorizedDomains.includes('mali');
    const canIk = authorizedDomains.includes('ik');
    const canStok = authorizedDomains.includes('stok');

    return forkJoin({
      hastalar: canKlinik ? this.hastaService.getTumHastalar() : of([] as Hasta[]),
      randevular: canKlinik ? this.randevuService.getRandevular() : of([] as Randevu[]),
      labIslemleri: canKlinik ? this.labService.getTumIslemler() : of([] as LabIslem[]),
      radyolojiIstekleri: canKlinik ? this.radyolojiService.getRadyolojiIstekleri() : of([] as RadyolojiIstek[]),
      faturalar: canMali ? this.faturaService.getFaturalar() : of([] as Fatura[]),
      personeller: canIk ? this.ikService.getPersoneller() : of([] as Personel[]),
      vardiyalar: canIk ? this.ikService.getVardiyaPlanlari() : of([] as VardiyaPlani[]),
      stokKalemleri: canStok ? this.stokService.getStokKalemleri() : of([] as StokKalemi[]),
      stokHareketleri: canStok ? this.stokService.getStokHareketleri() : of([] as StokHareketi[]),
    }).pipe(
      map((raw) => {
        // Scope department filter list strictly to authorized domains
        const deptSet = new Set<string>();
        if (canKlinik) {
          raw.randevular.forEach((r) => r.poliklinikAdi && deptSet.add(r.poliklinikAdi));
          raw.labIslemleri.forEach((l) => l.departman && deptSet.add(l.departman));
        }
        if (canIk) {
          raw.personeller.forEach((p) => p.departman && deptSet.add(p.departman));
        }
        const availableDepartments = Array.from(deptSet).sort((a, b) => a.localeCompare(b, 'tr'));

        const deptFilter = filter.departman && filter.departman !== 'Tümü' ? filter.departman : null;
        const hasDateFilter = Boolean(filter.startDate || filter.endDate);

        const inDateRange = (value: Date | string | undefined): boolean => {
          if (!hasDateFilter) return true;
          if (!value) return false;
          const dt = new Date(value);
          // Invalid date values must NOT pass an active date filter
          if (Number.isNaN(dt.getTime())) return false;
          if (filter.startDate) {
            const s = new Date(filter.startDate);
            if (Number.isNaN(s.getTime())) return false;
            s.setHours(0, 0, 0, 0);
            if (dt < s) return false;
          }
          if (filter.endDate) {
            const e = new Date(filter.endDate);
            if (Number.isNaN(e.getTime())) return false;
            e.setHours(23, 59, 59, 999);
            if (dt > e) return false;
          }
          return true;
        };

        let hastaRandevu: RaporSnapshot['hastaRandevu'] = null;
        let poliklinik: RaporSnapshot['poliklinik'] = null;
        let labRadyoloji: RaporSnapshot['labRadyoloji'] = null;

        if (canKlinik) {
          const filteredHastalar = raw.hastalar.filter((h) => inDateRange(h.kayitTarihi));
          const filteredRandevular = raw.randevular.filter(
            (r) => inDateRange(r.randevuTarihi) && (!deptFilter || r.poliklinikAdi === deptFilter)
          );

          const trendMap = new Map<string, number>();
          filteredRandevular
            .slice()
            .sort((a, b) => new Date(a.randevuTarihi).getTime() - new Date(b.randevuTarihi).getTime())
            .forEach((r) => {
              const key = this.formatDateTr(r.randevuTarihi);
              trendMap.set(key, (trendMap.get(key) ?? 0) + 1);
            });

          hastaRandevu = {
            toplamHasta: filteredHastalar.length,
            aktifHasta: filteredHastalar.filter((h) => h.aktif !== false).length,
            toplamRandevu: filteredRandevular.length,
            tamamlananRandevu: filteredRandevular.filter((r) => r.durum === 'Tamamlandı').length,
            bekleyenRandevu: filteredRandevular.filter(
              (r) => r.durum === 'Bekliyor' || r.durum === 'Geldi' || r.durum === 'Devam Ediyor'
            ).length,
            trendLabels: Array.from(trendMap.keys()),
            trendValues: Array.from(trendMap.values()),
            hastalar: filteredHastalar,
            randevular: filteredRandevular,
          };

          const polMap = new Map<string, PoliklinikPerfRow>();
          filteredRandevular.forEach((r) => {
            const name = r.poliklinikAdi || 'Genel';
            const entry = polMap.get(name) ?? {
              poliklinik: name,
              toplamRandevu: 0,
              tamamlanan: 0,
              bekleyen: 0,
              iptal: 0,
              tamamlanmaOrani: 0,
            };
            entry.toplamRandevu += 1;
            if (r.durum === 'Tamamlandı') entry.tamamlanan += 1;
            else if (r.durum === 'İptal') entry.iptal += 1;
            else entry.bekleyen += 1;
            entry.tamamlanmaOrani = entry.toplamRandevu
              ? Math.round((entry.tamamlanan / entry.toplamRandevu) * 100)
              : 0;
            polMap.set(name, entry);
          });
          const polRows = Array.from(polMap.values()).sort((a, b) => b.toplamRandevu - a.toplamRandevu);
          poliklinik = {
            rows: polRows,
            chartLabels: polRows.map((p) => p.poliklinik),
            toplamSeries: polRows.map((p) => p.toplamRandevu),
            tamamlananSeries: polRows.map((p) => p.tamamlanan),
          };

          const filteredLab = raw.labIslemleri.filter(
            (l) => inDateRange(l.istenmeTarihi) && (!deptFilter || l.departman === deptFilter)
          );
          const filteredRad = raw.radyolojiIstekleri.filter(
            (r) => inDateRange(r.istekTarihi) && (!deptFilter || r.poliklinikAdi === deptFilter)
          );

          const isLabApproved = (l: LabIslem) => l.durum === 'Onaylandı' || l.durum === 'Tamamlandı';
          const isRadApproved = (r: RadyolojiIstek) =>
            r.rapor?.onayDurum === 'Onaylandı' ||
            r.durum === RadyolojiDurum.RAPOR_TAMAMLANDI ||
            r.durum === RadyolojiDurum.TESLIM_EDILDI;

          const rows: TetkikOzetRow[] = [
            ...filteredLab.map((l) => ({
              tip: 'Laboratuvar' as const,
              kodVeyaAd: `${l.testAdi} (${l.kategori})`,
              departman: l.departman,
              tarih: new Date(l.istenmeTarihi),
              durum: l.durum,
              onayli: isLabApproved(l),
            })),
            ...filteredRad.map((r) => ({
              tip: 'Radyoloji' as const,
              kodVeyaAd: `${r.tetkikAdi} (${r.tetkikTuru})`,
              departman: r.poliklinikAdi || 'Radyoloji',
              tarih: new Date(r.istekTarihi),
              durum: r.durum,
              onayli: isRadApproved(r),
            })),
          ].sort((a, b) => b.tarih.getTime() - a.tarih.getTime());

          const onayliLab = filteredLab.filter(isLabApproved).length;
          const onayliRadyoloji = filteredRad.filter(isRadApproved).length;

          labRadyoloji = {
            toplamLab: filteredLab.length,
            onayliLab,
            toplamRadyoloji: filteredRad.length,
            onayliRadyoloji,
            chartLabels: ['Laboratuvar', 'Radyoloji'],
            bekleyenSeries: [filteredLab.length - onayliLab, filteredRad.length - onayliRadyoloji],
            tamamlananSeries: [onayliLab, onayliRadyoloji],
            rows,
          };
        }

        let mali: RaporSnapshot['mali'] = null;
        if (canMali) {
          const filteredFaturalar = raw.faturalar.filter((f) => f.durum !== 'İptal' && inDateRange(f.tarih));
          const trendMap = new Map<string, { toplam: number; tahsil: number }>();
          filteredFaturalar
            .slice()
            .sort((a, b) => new Date(a.tarih).getTime() - new Date(b.tarih).getTime())
            .forEach((f) => {
              const key = this.formatDateTr(f.tarih);
              const cur = trendMap.get(key) ?? { toplam: 0, tahsil: 0 };
              cur.toplam += f.toplamTutar;
              cur.tahsil += f.odenentTutar;
              trendMap.set(key, cur);
            });

          mali = {
            toplamFaturaTutari: filteredFaturalar.reduce((s, f) => s + Math.round(f.toplamTutar * 100), 0) / 100,
            tahsilEdilenTutar: filteredFaturalar.reduce((s, f) => s + Math.round(f.odenentTutar * 100), 0) / 100,
            bekleyenTutar: filteredFaturalar.reduce((s, f) => s + Math.round(f.kalanTutar * 100), 0) / 100,
            sgkPayiTutari: filteredFaturalar.reduce((s, f) => s + Math.round((f.sigorta?.tutari ?? 0) * 100), 0) / 100,
            faturaSayisi: filteredFaturalar.length,
            odenenSayisi: filteredFaturalar.filter((f) => f.durum === 'Ödendi').length,
            trendLabels: Array.from(trendMap.keys()),
            toplamSeries: Array.from(trendMap.values()).map((v) => v.toplam),
            tahsilatSeries: Array.from(trendMap.values()).map((v) => v.tahsil),
            faturalar: filteredFaturalar,
          };
        }

        let ik: RaporSnapshot['ik'] = null;
        if (canIk) {
          const filteredPersonel = raw.personeller.filter((p) => !deptFilter || p.departman === deptFilter);
          const personelIds = new Set(filteredPersonel.map((p) => p.id));
          const filteredVardiya = raw.vardiyalar.filter(
            (v) => inDateRange(v.tarih) && (!deptFilter || personelIds.has(v.personelId))
          );

          const deptMap = new Map<string, number>();
          filteredPersonel.forEach((p) => {
            deptMap.set(p.departman, (deptMap.get(p.departman) ?? 0) + 1);
          });

          ik = {
            toplamPersonel: filteredPersonel.length,
            aktifPersonel: filteredPersonel.filter((p) => p.durum === 'Aktif').length,
            izinliPersonel: filteredPersonel.filter((p) => p.durum === 'İzinli').length,
            toplamVardiya: filteredVardiya.length,
            departmanLabels: Array.from(deptMap.keys()),
            departmanCounts: Array.from(deptMap.values()),
            personeller: filteredPersonel,
            vardiyalar: filteredVardiya,
          };
        }

        let stok: RaporSnapshot['stok'] = null;
        if (canStok) {
          const filteredKalemler = raw.stokKalemleri.filter((k) => inDateRange(k.kayitTarihi));
          const filteredHareketler = raw.stokHareketleri.filter((h) => inDateRange(h.tarih));
          const kritikKalemler = filteredKalemler.filter(
            (k) => k.durum === 'Kritik' || k.stokMiktari <= k.minStokSeviyesi
          );

          const katMap = new Map<string, number>();
          filteredKalemler.forEach((k) => {
            katMap.set(k.kategori, (katMap.get(k.kategori) ?? 0) + k.toplamDeger);
          });

          stok = {
            toplamKalem: filteredKalemler.length,
            kritikKalem: kritikKalemler.length,
            toplamStokDegeri: filteredKalemler.reduce((s, k) => s + Math.round(k.toplamDeger * 100), 0) / 100,
            hareketSayisi: filteredHareketler.length,
            kategoriLabels: Array.from(katMap.keys()),
            kategoriDegerSeries: Array.from(katMap.values()),
            kritikKalemler,
            hareketler: filteredHareketler,
          };
        }

        return {
          authorizedDomains,
          availableDepartments,
          hastaRandevu,
          poliklinik,
          labRadyoloji,
          mali,
          ik,
          stok,
        };
      })
    );
  }

  exportCsv(tab: RaporTabKey, snapshot: RaporSnapshot): CsvExportResult {
    const domain = TAB_DOMAIN_MAP[tab];
    if (!this.canExportDomain(domain)) {
      return { ok: false, error: 'Bu rapor alanını CSV olarak dışa aktarma yetkiniz bulunmamaktadır.' };
    }

    const lines: string[] = [];
    let filename = `hbys-${tab}.csv`;

    switch (tab) {
      case 'hastaRandevu': {
        if (!snapshot.hastaRandevu) return { ok: false, error: 'Klinik veri bulunamadı.' };
        lines.push('Randevu ID;Hasta;Poliklinik;Doktor;Tarih;Durum;Tür');
        snapshot.hastaRandevu.randevular.forEach((r) => {
          lines.push(
            [
              r.id,
              `${r.hastaAdi} ${r.hastaSoyadi}`,
              r.poliklinikAdi,
              r.doktorAdi,
              this.formatDateTr(r.randevuTarihi),
              r.durum,
              r.randevuTuru,
            ]
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-hasta-randevu-raporu.csv';
        break;
      }
      case 'poliklinik': {
        if (!snapshot.poliklinik) return { ok: false, error: 'Poliklinik verisi bulunamadı.' };
        lines.push('Poliklinik;Toplam Randevu;Tamamlanan;Bekleyen;İptal;Tamamlanma (%)');
        snapshot.poliklinik.rows.forEach((p) => {
          lines.push(
            [p.poliklinik, p.toplamRandevu, p.tamamlanan, p.bekleyen, p.iptal, `${p.tamamlanmaOrani}%`]
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-poliklinik-performans.csv';
        break;
      }
      case 'labRadyoloji': {
        if (!snapshot.labRadyoloji) return { ok: false, error: 'Tetkik verisi bulunamadı.' };
        lines.push('Tip;Tetkik;Departman;Tarih;Durum;Onay');
        snapshot.labRadyoloji.rows.forEach((t) => {
          lines.push(
            [t.tip, t.kodVeyaAd, t.departman, this.formatDateTr(t.tarih), t.durum, t.onayli ? 'Onaylı' : 'Bekliyor']
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-lab-radyoloji-raporu.csv';
        break;
      }
      case 'mali': {
        if (!snapshot.mali) return { ok: false, error: 'Mali veri bulunamadı.' };
        lines.push('Fatura No;Hasta;Tarih;Durum;Toplam (TRY);Ödenen (TRY);Kalan (TRY)');
        snapshot.mali.faturalar.forEach((f) => {
          lines.push(
            [
              f.faturaNo,
              `${f.hasta.ad} ${f.hasta.soyad}`,
              this.formatDateTr(f.tarih),
              f.durum,
              f.toplamTutar.toFixed(2),
              f.odenentTutar.toFixed(2),
              f.kalanTutar.toFixed(2),
            ]
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-mali-gelir-raporu.csv';
        break;
      }
      case 'ik': {
        if (!snapshot.ik) return { ok: false, error: 'Personel verisi bulunamadı.' };
        lines.push('Sicil No;Ad Soyad;Departman;Pozisyon;Durum;İşe Başlama');
        snapshot.ik.personeller.forEach((p) => {
          lines.push(
            [
              p.sicilNo,
              `${p.ad} ${p.soyad}`,
              p.departman,
              p.pozisyon,
              p.durum,
              this.formatDateTr(p.iseBaslamaTarihi),
            ]
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-personel-vardiya-raporu.csv';
        break;
      }
      case 'stok': {
        if (!snapshot.stok) return { ok: false, error: 'Stok verisi bulunamadı.' };
        lines.push('Stok Kalemi;Hareket Tipi;Miktar;Tutar (TRY);Tarih;Kullanıcı');
        snapshot.stok.hareketler.forEach((h) => {
          lines.push(
            [
              h.stokKalemiAdi,
              h.hareketTipi,
              h.miktar,
              h.toplamTutar.toFixed(2),
              this.formatDateTr(h.tarih),
              h.kullanici,
            ]
              .map((v) => this.escapeCsv(v))
              .join(';')
          );
        });
        filename = 'hbys-stok-hareket-raporu.csv';
        break;
      }
    }

    return {
      ok: true,
      filename,
      csv: `\uFEFF${lines.join('\r\n')}`,
    };
  }

  private formatDateTr(value: Date | string): string {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /**
   * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes special characters.
   */
  public escapeCsv(value: unknown): string {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }
}
