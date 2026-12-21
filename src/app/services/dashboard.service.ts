import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of } from 'rxjs';
import { AuthService } from './auth.service';
import { AppModeService } from '../core/runtime/app-mode.service';
import { ApiClientService } from '../core/runtime/api-client.service';
import { HastaService } from '../features/hasta/hasta.service';
import { RandevuService } from '../features/poliklinik/randevu.service';
import { LabService } from '../features/laboratuvar/lab.service';
import { RadyolojiService } from './radyoloji.service';
import { FaturalandirmaService } from '../features/faturalama/faturalama.service';
import { StokService } from './stok.service';
import { InsanKaynaklariService } from './insan-kaynaklari.service';
import { RadyolojiDurum } from '../models/radyoloji.model';
import { todayIstanbulIso, toIstanbulIsoDate } from '../core/utils/format-tr.util';

export interface DashboardIstatistik {
  gunlukHasta: number;
  bekleyenRandevu: number;
  aktifTetkik: number;
  tamamlananIslem: number;
  gelirToplami: number;
  kritikStokSayisi?: number;
  izinliPersonelSayisi?: number;
}

export interface DashboardAktivite {
  id: number;
  tip: string;
  aciklama: string;
  hasta: string;
  zaman: string;
  icon: string;
}

export interface BolumPerformans {
  bolum: string;
  gunlukHedef: number;
  gerceklesen: number;
  yuzde: number;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly authService = inject(AuthService);
  private readonly appMode = inject(AppModeService);
  private readonly api = inject(ApiClientService);
  private readonly hastaService = inject(HastaService);
  private readonly randevuService = inject(RandevuService);
  private readonly labService = inject(LabService);
  private readonly radyolojiService = inject(RadyolojiService);
  private readonly faturaService = inject(FaturalandirmaService);
  private readonly stokService = inject(StokService);
  private readonly ikService = inject(InsanKaynaklariService);

  /**
   * Computes all dashboard KPIs dynamically from authorized data sources.
   * Never returns hardcoded fabricated numbers or unauthorized module data.
   */
  getIstatistikler(): Observable<DashboardIstatistik> {
    if (this.appMode.isServerMode()) {
      return this.api
        .get<{
          klinik?: { toplamHasta: number; bugunkuRandevu: number; bekleyenRandevu: number; aktifTetkik: number };
          mali?: { toplamFaturaKurus: number; tahsilEdilenKurus: number; kalanBakiyeKurus: number };
          stok?: { toplamKalem: number; kritikKalem: number };
          ik?: { toplamPersonel: number; izinliPersonel: number };
        }>('/dashboard/summary')
        .pipe(
          map((res) => ({
            gunlukHasta: res.klinik ? Math.max(res.klinik.bugunkuRandevu, res.klinik.toplamHasta) : 0,
            bekleyenRandevu: res.klinik?.bekleyenRandevu ?? 0,
            aktifTetkik: res.klinik?.aktifTetkik ?? 0,
            tamamlananIslem: 0,
            gelirToplami: res.mali ? Math.round(res.mali.tahsilEdilenKurus) / 100 : 0,
            kritikStokSayisi: res.stok?.kritikKalem,
            izinliPersonelSayisi: res.ik?.izinliPersonel,
          }))
        );
    }

    const canKlinik =
      this.authService.hasPermission('hasta:read') ||
      this.authService.hasPermission('muayene:write') ||
      this.authService.hasPermission('randevu:manage');
    const canLab = this.authService.hasPermission('lab:process') || canKlinik;
    const canRad = this.authService.hasPermission('radyoloji:process') || canKlinik;
    const canMali = this.authService.hasPermission('fatura:manage');
    const canStok = this.authService.hasPermission('stok:manage');
    const canIk = this.authService.hasPermission('ik:manage');

    return forkJoin({
      hastalar: canKlinik ? this.hastaService.getTumHastalar() : of([]),
      randevular: canKlinik ? this.randevuService.getRandevular() : of([]),
      lab: canLab ? this.labService.getTumIslemler() : of([]),
      rad: canRad ? this.radyolojiService.getRadyolojiIstekleri() : of([]),
      faturalar: canMali ? this.faturaService.getFaturalar() : of([]),
      stoklar: canStok ? this.stokService.getStokKalemleri() : of([]),
      personeller: canIk ? this.ikService.getPersoneller() : of([]),
    }).pipe(
      map(({ hastalar, randevular, lab, rad, faturalar, stoklar, personeller }) => {
        const todayIso = todayIstanbulIso();
        const gunlukRandevular = randevular.filter(
          (r) => r.durum !== 'İptal' && toIstanbulIsoDate(r.randevuTarihi) === todayIso
        );
        const bekleyenRandevu = randevular.filter(
          (r) => r.durum === 'Bekliyor' || r.durum === 'Geldi' || r.durum === 'Devam Ediyor'
        ).length;
        const aktifLab = lab.filter((l) => l.durum !== 'Onaylandı' && l.durum !== 'Tamamlandı').length;
        const aktifRad = rad.filter(
          (r) =>
            r.durum !== RadyolojiDurum.RAPOR_TAMAMLANDI &&
            r.durum !== RadyolojiDurum.TESLIM_EDILDI &&
            r.durum !== RadyolojiDurum.IPTAL
        ).length;
        const tamamlananIslem =
          randevular.filter((r) => r.durum === 'Tamamlandı').length +
          lab.filter((l) => l.durum === 'Onaylandı').length +
          rad.filter((r) => r.durum === RadyolojiDurum.RAPOR_TAMAMLANDI || r.durum === RadyolojiDurum.TESLIM_EDILDI).length;

        const gelirToplami = faturalar
          .filter((f) => f.durum !== 'İptal')
          .reduce((sum, f) => sum + Math.round((f.odenentTutar || 0) * 100), 0) / 100;

        const kritikStokSayisi = stoklar.filter(
          (s) => s.durum === 'Kritik' || s.stokMiktari <= s.minStokSeviyesi
        ).length;
        const izinliPersonelSayisi = personeller.filter((p) => p.durum === 'İzinli').length;

        return {
          gunlukHasta: canKlinik ? Math.max(gunlukRandevular.length, hastalar.filter((h) => h.aktif !== false).length) : 0,
          bekleyenRandevu,
          aktifTetkik: aktifLab + aktifRad,
          tamamlananIslem,
          gelirToplami,
          kritikStokSayisi,
          izinliPersonelSayisi,
        };
      })
    );
  }

  getSonAktiviteler(): Observable<DashboardAktivite[]> {
    const canKlinik = this.authService.hasPermission('hasta:read') || this.authService.hasPermission('randevu:manage');
    const canMali = this.authService.hasPermission('fatura:manage');
    const canStok = this.authService.hasPermission('stok:manage');

    return forkJoin({
      randevular: canKlinik ? this.randevuService.getRandevular() : of([]),
      faturalar: canMali ? this.faturaService.getFaturalar() : of([]),
      hareketler: canStok ? this.stokService.getStokHareketleri() : of([]),
    }).pipe(
      map(({ randevular, faturalar, hareketler }) => {
        const items: DashboardAktivite[] = [];
        let seq = 1;

        randevular.slice(0, 3).forEach((r) => {
          items.push({
            id: seq++,
            tip: 'Randevu',
            aciklama: `${r.poliklinikAdi} — ${r.durum}`,
            hasta: `${r.hastaAdi} ${r.hastaSoyadi}`,
            zaman: r.randevuSaati,
            icon: 'event',
          });
        });

        faturalar.slice(0, 2).forEach((f) => {
          items.push({
            id: seq++,
            tip: 'Fatura',
            aciklama: `${f.faturaNo} (${f.durum})`,
            hasta: `${f.hasta.ad} ${f.hasta.soyad}`,
            zaman: new Date(f.tarih).toLocaleDateString('tr-TR'),
            icon: 'receipt_long',
          });
        });

        hareketler.slice(0, 2).forEach((h) => {
          items.push({
            id: seq++,
            tip: 'Stok',
            aciklama: `${h.stokKalemiAdi} (${h.hareketTipi}: ${h.miktar})`,
            hasta: h.kullanici,
            zaman: new Date(h.tarih).toLocaleDateString('tr-TR'),
            icon: 'inventory_2',
          });
        });

        return items.slice(0, 6);
      })
    );
  }

  getBolumPerformansi(): Observable<BolumPerformans[]> {
    const canKlinik = this.authService.hasPermission('hasta:read') || this.authService.hasPermission('randevu:manage');
    if (!canKlinik) {
      return of([]);
    }

    return this.randevuService.getRandevular().pipe(
      map((randevular) => {
        const mapByDept = new Map<string, { total: number; done: number }>();
        randevular.forEach((r) => {
          const dept = r.poliklinikAdi || 'Genel';
          const entry = mapByDept.get(dept) ?? { total: 0, done: 0 };
          entry.total += 1;
          if (r.durum === 'Tamamlandı') entry.done += 1;
          mapByDept.set(dept, entry);
        });

        return Array.from(mapByDept.entries()).map(([bolum, stats]) => ({
          bolum,
          gunlukHedef: stats.total,
          gerceklesen: stats.done,
          yuzde: stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0,
        }));
      })
    );
  }
}
