import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import type { EChartsCoreOption } from 'echarts/core';
import {
  RaporDomain,
  RaporSnapshot,
  RaporTabKey,
  RaporlamaService,
} from '../../services/raporlama.service';
import { RaporChartComponent } from './rapor-chart.component';

@Component({
  selector: 'app-raporlama',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSnackBarModule,
    RaporChartComponent,
  ],
  templateUrl: './raporlama.component.html',
  styleUrl: './raporlama.component.css',
})
export class RaporlamaComponent implements OnInit {
  private readonly raporlamaService = inject(RaporlamaService);
  private readonly snackBar = inject(MatSnackBar);

  readonly snapshot = signal<RaporSnapshot | null>(null);

  startDateStr = '';
  endDateStr = '';
  selectedDepartman = 'Tümü';
  tableSearch = '';

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    const startDate = this.startDateStr ? new Date(this.startDateStr) : null;
    const endDate = this.endDateStr ? new Date(this.endDateStr) : null;
    this.raporlamaService
      .getSnapshot({
        startDate,
        endDate,
        departman: this.selectedDepartman,
      })
      .subscribe((snap) => this.snapshot.set(snap));
  }

  resetFilters(): void {
    this.startDateStr = '';
    this.endDateStr = '';
    this.selectedDepartman = 'Tümü';
    this.tableSearch = '';
    this.loadReports();
  }

  canExport(domain: RaporDomain): boolean {
    return this.raporlamaService.canExportDomain(domain);
  }

  downloadCsv(tab: RaporTabKey): void {
    const snap = this.snapshot();
    if (!snap) return;
    const result = this.raporlamaService.exportCsv(tab, snap);
    if (!result.ok || !result.csv || !result.filename) {
      this.snackBar.open(result.error || 'Dışa aktarma başarısız.', 'Kapat', { duration: 3000 });
      return;
    }

    if (typeof document !== 'undefined') {
      const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
    this.snackBar.open(`${result.filename} indirildi.`, 'Tamam', { duration: 2500 });
  }

  readonly filteredRandevular = computed(() => {
    const list = this.snapshot()?.hastaRandevu?.randevular ?? [];
    const q = this.tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        `${r.hastaAdi} ${r.hastaSoyadi}`.toLowerCase().includes(q) ||
        r.doktorAdi.toLowerCase().includes(q) ||
        r.poliklinikAdi.toLowerCase().includes(q)
    );
  });

  readonly filteredTetkikler = computed(() => {
    const list = this.snapshot()?.labRadyoloji?.rows ?? [];
    const q = this.tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.kodVeyaAd.toLowerCase().includes(q) ||
        t.departman.toLowerCase().includes(q) ||
        t.tip.toLowerCase().includes(q)
    );
  });

  readonly filteredFaturalar = computed(() => {
    const list = this.snapshot()?.mali?.faturalar ?? [];
    const q = this.tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (f) =>
        f.faturaNo.toLowerCase().includes(q) ||
        `${f.hasta.ad} ${f.hasta.soyad}`.toLowerCase().includes(q) ||
        f.durum.toLowerCase().includes(q)
    );
  });

  readonly filteredPersoneller = computed(() => {
    const list = this.snapshot()?.ik?.personeller ?? [];
    const q = this.tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        `${p.ad} ${p.soyad}`.toLowerCase().includes(q) ||
        p.departman.toLowerCase().includes(q) ||
        p.pozisyon.toLowerCase().includes(q)
    );
  });

  readonly filteredStokHareketleri = computed(() => {
    const list = this.snapshot()?.stok?.hareketler ?? [];
    const q = this.tableSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (h) =>
        h.stokKalemiAdi.toLowerCase().includes(q) ||
        h.hareketTipi.toLowerCase().includes(q) ||
        h.kullanici.toLowerCase().includes(q)
    );
  });

  readonly hastaTrendChart = computed<EChartsCoreOption>(() => {
    const hr = this.snapshot()?.hastaRandevu;
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 24, bottom: 28 },
      xAxis: { type: 'category', data: hr?.trendLabels ?? [] },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          name: 'Randevu',
          type: 'line',
          smooth: true,
          data: hr?.trendValues ?? [],
          itemStyle: { color: '#0d9488' },
          areaStyle: { color: 'rgba(13, 148, 136, 0.14)' },
        },
      ],
    };
  });

  readonly poliklinikChart = computed<EChartsCoreOption>(() => {
    const pol = this.snapshot()?.poliklinik;
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Toplam', 'Tamamlanan'], top: 0 },
      grid: { left: 40, right: 20, top: 32, bottom: 28 },
      xAxis: { type: 'category', data: pol?.chartLabels ?? [] },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        { name: 'Toplam', type: 'bar', data: pol?.toplamSeries ?? [], itemStyle: { color: '#0f2442' } },
        { name: 'Tamamlanan', type: 'bar', data: pol?.tamamlananSeries ?? [], itemStyle: { color: '#0d9488' } },
      ],
    };
  });

  readonly labRadChart = computed<EChartsCoreOption>(() => {
    const lr = this.snapshot()?.labRadyoloji;
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Onaylı', 'Bekleyen'], top: 0 },
      grid: { left: 40, right: 20, top: 32, bottom: 28 },
      xAxis: { type: 'category', data: lr?.chartLabels ?? [] },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        { name: 'Onaylı', type: 'bar', data: lr?.tamamlananSeries ?? [], itemStyle: { color: '#0d9488' } },
        { name: 'Bekleyen', type: 'bar', data: lr?.bekleyenSeries ?? [], itemStyle: { color: '#d97706' } },
      ],
    };
  });

  readonly maliChart = computed<EChartsCoreOption>(() => {
    const m = this.snapshot()?.mali;
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Toplam Fatura (₺)', 'Tahsilat (₺)'], top: 0 },
      grid: { left: 55, right: 20, top: 32, bottom: 28 },
      xAxis: { type: 'category', data: m?.trendLabels ?? [] },
      yAxis: { type: 'value' },
      series: [
        { name: 'Toplam Fatura (₺)', type: 'bar', data: m?.toplamSeries ?? [], itemStyle: { color: '#0f2442' } },
        { name: 'Tahsilat (₺)', type: 'line', smooth: true, data: m?.tahsilatSeries ?? [], itemStyle: { color: '#0d9488' } },
      ],
    };
  });

  readonly ikChart = computed<EChartsCoreOption>(() => {
    const ik = this.snapshot()?.ik;
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 24, bottom: 28 },
      xAxis: { type: 'category', data: ik?.departmanLabels ?? [] },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        { name: 'Personel', type: 'bar', data: ik?.departmanCounts ?? [], itemStyle: { color: '#0f2442' } },
      ],
    };
  });

  readonly stokChart = computed<EChartsCoreOption>(() => {
    const st = this.snapshot()?.stok;
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 55, right: 20, top: 24, bottom: 28 },
      xAxis: { type: 'category', data: st?.kategoriLabels ?? [] },
      yAxis: { type: 'value' },
      series: [
        { name: 'Stok Değeri (₺)', type: 'bar', data: st?.kategoriDegerSeries ?? [], itemStyle: { color: '#0d9488' } },
      ],
    };
  });
}
