import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatChipsModule } from '@angular/material/chips';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatBadgeModule } from '@angular/material/badge';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FaturalandirmaService } from '../faturalama/faturalama.service';
import { Fatura } from '../../models/fatura.model';
import { formatTrCurrency, maskTcKimlik } from '../../core/utils/format-tr.util';

@Component({
  selector: 'app-mali-isler',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatGridListModule,
    MatChipsModule,
    MatTabsModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatBadgeModule,
    MatSnackBarModule,
  ],
  templateUrl: './mali-isler.component.html',
  styleUrls: ['./mali-isler.component.scss'],
})
export class MaliIslerComponent implements OnInit {
  private readonly faturalandirmaService = inject(FaturalandirmaService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  istatistikler = {
    gunlukGelir: 0,
    bekleyenTahsilat: 0,
    aylikGelir: 0,
  };

  faturalar: Fatura[] = [];
  bekleyenFaturalar: Fatura[] = [];
  filteredFaturalar: Fatura[] = [];

  selectedDurum = '';
  selectedSigorta = '';

  displayedColumns: string[] = ['faturaNo', 'hasta', 'tarih', 'tutar', 'sigorta', 'durum', 'actions'];

  sgkBekleyenSayisi = 0;
  sgkOnanlanSayisi = 0;

  ngOnInit(): void {
    this.loadFaturalar();
  }

  loadFaturalar(): void {
    this.faturalandirmaService.getFaturalar().subscribe((faturalar) => {
      this.faturalar = faturalar;
      this.bekleyenFaturalar = faturalar.filter((f) => f.durum !== 'Ödendi' && f.durum !== 'İptal');
      this.filterFaturalar();
      this.recomputeStats();
    });

    this.faturalandirmaService.getSGKBildirimleri().subscribe((list) => {
      this.sgkBekleyenSayisi = list.filter((s) => s.durum === 'Bekliyor' || s.durum === 'Gönderildi').length;
      this.sgkOnanlanSayisi = list.filter((s) => s.durum === 'Onaylandı').length;
    });
  }

  private recomputeStats(): void {
    const active = this.faturalar.filter((f) => f.durum !== 'İptal');
    const todayStr = new Date().toDateString();
    const gunlukKurus = active
      .filter((f) => new Date(f.tarih).toDateString() === todayStr)
      .reduce((s, f) => s + Math.round(f.odenentTutar * 100), 0);
    const bekleyenKurus = active.reduce((s, f) => s + Math.round(f.kalanTutar * 100), 0);
    const aylikKurus = active.reduce((s, f) => s + Math.round(f.odenentTutar * 100), 0);

    this.istatistikler = {
      gunlukGelir: gunlukKurus / 100,
      bekleyenTahsilat: bekleyenKurus / 100,
      aylikGelir: aylikKurus / 100,
    };
  }

  filterFaturalar(): void {
    this.filteredFaturalar = this.faturalar.filter((fatura) => {
      const durumMatch = !this.selectedDurum || fatura.durum === this.selectedDurum;
      const sigortaMatch = !this.selectedSigorta || fatura.sigorta.tip === this.selectedSigorta;
      return durumMatch && sigortaMatch;
    });
  }

  getDurumClass(durum: string): string {
    return `durum-${durum.toLowerCase().replace(/\s+/g, '-')}`;
  }

  getSigortaClass(sigorta: string): string {
    return `sigorta-${sigorta.toLowerCase()}`;
  }

  maskTc(tc?: string): string {
    return maskTcKimlik(tc);
  }

  yeniFaturaOlustur(): void {
    this.router.navigate(['/muhasebe-ekrani']);
  }

  odemeAl(fatura: Fatura): void {
    if (fatura.durum === 'Ödendi' || fatura.durum === 'İptal' || fatura.kalanTutar <= 0) {
      this.snackBar.open('Bu fatura için tahsil edilecek kalan bakiye bulunmamaktadır.', 'Tamam', { duration: 3000 });
      return;
    }
    this.faturalandirmaService.odemeAl(fatura.id, fatura.kalanTutar, 'Kredi Kartı').subscribe((ok) => {
      if (ok) {
        this.loadFaturalar();
        this.snackBar.open(
          `${fatura.faturaNo} için ${formatTrCurrency(fatura.kalanTutar)} tahsilat alındı.`,
          'Tamam',
          { duration: 3500 }
        );
      } else {
        this.snackBar.open('Tahsilat işlemi doğrulanamadı.', 'Tamam', { duration: 3500 });
      }
    });
  }

  faturaDetay(fatura: Fatura): void {
    const hastaPayi = fatura.hastaPayi ?? fatura.toplamTutar - fatura.sigorta.tutari;
    this.snackBar.open(
      `${fatura.faturaNo} | Toplam: ${formatTrCurrency(fatura.toplamTutar)} | Sigorta (%${fatura.sigorta.orani}): ${formatTrCurrency(fatura.sigorta.tutari)} | Hasta Payı: ${formatTrCurrency(hastaPayi)} | Kalan: ${formatTrCurrency(fatura.kalanTutar)}`,
      'Kapat',
      { duration: 6000 }
    );
  }

  faturaYazdir(fatura: Fatura): void {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    } else {
      this.snackBar.open(`${fatura.faturaNo} yazdırma bu ortamda desteklenmiyor.`, 'Tamam', { duration: 3000 });
    }
  }
}
