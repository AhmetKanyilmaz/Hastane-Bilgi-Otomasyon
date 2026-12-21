import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatGridListModule } from '@angular/material/grid-list';
import { FaturalandirmaService, ServiceCatalogEntry } from './faturalama.service';
import { Fatura, FaturaItem, MaliRapor } from '../../models/fatura.model';
import { HastaService } from '../hasta/hasta.service';
import { Hasta } from '../../models/hasta.model';

@Component({
  selector: 'app-muhasebe-ekrani',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatTabsModule,
    MatTableModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatBadgeModule,
    MatDividerModule,
    MatDialogModule,
    MatSnackBarModule,
    MatGridListModule
  ],
  templateUrl: './muhasebe-ekrani.component.html',
  styleUrls: ['./muhasebe-ekrani.component.scss']
})
export class MuhasebeEkraniComponent implements OnInit {
  faturalar: Fatura[] = [];
  filteredFaturalar: Fatura[] = [];
  bekleyenFaturalar: Fatura[] = [];
  selectedFaturaDurum: string = '';
  
  sgkBildirimleri: any[] = [];
  maliRapor: MaliRapor | null = null;

  // Ödeme formu
  selectedOdemeFatura: Fatura | null = null;
  odemeTutari: number = 0;
  odemeTipi: string = '';

  yeniFaturaAcik = false;
  yeniFaturaYukleniyor = false;
  hastalar: Hasta[] = [];
  hizmetKatalogu: ServiceCatalogEntry[] = [];
  yeniFaturaForm = {
    hastaId: '',
    hizmetKod: '',
    miktar: 1,
    sigortaTip: 'SGK' as 'SGK' | 'Özel' | 'Yok',
  };

  constructor(
    private faturalandirmaService: FaturalandirmaService,
    private hastaService: HastaService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
    this.hastaService.getTumHastalar().subscribe({
      next: (list) => {
        this.hastalar = list;
        this.cdr.markForCheck();
      },
    });
    this.faturalandirmaService.getHizmetKatalogu().subscribe({
      next: (cat) => {
        this.hizmetKatalogu = cat;
        if (cat.length > 0 && !this.yeniFaturaForm.hizmetKod) {
          this.yeniFaturaForm.hizmetKod = cat[0].kod;
        }
        this.cdr.markForCheck();
      },
    });
  }

  loadData(): void {
    this.loadFaturalar();
    this.loadSGKBildirimleri();
    this.loadMaliRapor();
  }

  loadFaturalar(): void {
    this.faturalandirmaService.getFaturalar().subscribe(faturalar => {
      this.faturalar = faturalar;
      this.filterFaturalar();
      this.cdr.markForCheck();
    });

    this.faturalandirmaService.getBekleyenFaturalar().subscribe(bekleyen => {
      this.bekleyenFaturalar = bekleyen;
      this.cdr.markForCheck();
    });
  }

  loadSGKBildirimleri(): void {
    this.faturalandirmaService.getSGKBildirimleri().subscribe(bildirimler => {
      this.sgkBildirimleri = bildirimler;
    });
  }

  loadMaliRapor(): void {
    this.faturalandirmaService.getMaliRapor().subscribe(rapor => {
      this.maliRapor = rapor;
      this.cdr.markForCheck();
    });
  }

  filterFaturalar(): void {
    if (this.selectedFaturaDurum) {
      this.filteredFaturalar = this.faturalar.filter(f => f.durum === this.selectedFaturaDurum);
    } else {
      this.filteredFaturalar = this.faturalar;
    }
  }

  yeniFatura(): void {
    this.yeniFaturaAcik = !this.yeniFaturaAcik;
  }

  kaydetYeniFatura(): void {
    const hizmet = this.hizmetKatalogu.find((h) => h.kod === this.yeniFaturaForm.hizmetKod);
    const miktar = Math.max(1, Math.round(Number(this.yeniFaturaForm.miktar || 1)));
    if (!this.yeniFaturaForm.hastaId || !hizmet) {
      this.snackBar.open('Hasta ve hizmet seçimi zorunludur.', 'Tamam', { duration: 3000 });
      return;
    }
    this.yeniFaturaYukleniyor = true;
    const item: FaturaItem = {
      id: `item_${Date.now()}`,
      kod: hizmet.kod,
      ad: hizmet.ad,
      kategori: hizmet.kategori,
      miktar,
      birimFiyat: hizmet.fiyat,
      toplam: hizmet.fiyat * miktar,
    };
    this.faturalandirmaService
      .createFatura(this.yeniFaturaForm.hastaId, [item], { sigortaTip: this.yeniFaturaForm.sigortaTip })
      .subscribe({
        next: (created) => {
          this.yeniFaturaYukleniyor = false;
          this.yeniFaturaAcik = false;
          this.snackBar.open(`${created.faturaNo} numaralı fatura oluşturuldu.`, 'Tamam', { duration: 3000 });
          this.loadData();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.yeniFaturaYukleniyor = false;
          this.snackBar.open(err?.message || 'Fatura oluşturulamadı.', 'Tamam', { duration: 4000 });
          this.cdr.markForCheck();
        },
      });
  }

  faturaDetay(fatura: Fatura): void {
    console.log('Fatura detay:', fatura);
    this.snackBar.open(`${fatura.faturaNo} detayları görüntüleniyor`, 'Tamam', {
      duration: 2000
    });
  }

  odemeAl(fatura: Fatura): void {
    this.selectedOdemeFatura = fatura;
    this.odemeTutari = fatura.kalanTutar;
  }

  processOdeme(): void {
    if (!this.selectedOdemeFatura || !this.odemeTutari || !this.odemeTipi) return;

    this.faturalandirmaService.odemeAl(
      this.selectedOdemeFatura.id, 
      this.odemeTutari, 
      this.odemeTipi
    ).subscribe(success => {
      if (success) {
        this.snackBar.open('Ödeme başarıyla kaydedildi', 'Tamam', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });

        // Formu temizle
        this.selectedOdemeFatura = null;
        this.odemeTutari = 0;
        this.odemeTipi = '';

        // Verileri yenile
        this.loadData();
      }
    });
  }

  sgkBildir(fatura: Fatura): void {
    this.faturalandirmaService.sgkBildirimi(fatura.id).subscribe(bildirim => {
      this.snackBar.open('SGK bildirimi oluşturuldu', 'Tamam', {
        duration: 3000,
        panelClass: ['success-snackbar']
      });

      this.loadSGKBildirimleri();
    });
  }

  getFaturaDurumClass(durum: string): string {
    return `fatura-${durum.toLowerCase().replace(' ', '-')}`;
  }

  getSGKDurumClass(durum: string): string {
    return `sgk-${durum.toLowerCase()}`;
  }

  getBekleyenSGKSayisi(): number {
    return this.sgkBildirimleri.filter(b => b.durum === 'Bekliyor').length;
  }

  getOnaymananSGKSayisi(): number {
    return this.sgkBildirimleri.filter(b => b.durum === 'Onaylandı').length;
  }

  getToplSGKTutar(): number {
    return this.sgkBildirimleri.reduce((total, b) => total + b.tutari, 0);
  }

  getOdemeOrani(): number {
    if (!this.maliRapor || this.maliRapor.toplamFatura === 0) return 0;
    return Math.round((this.maliRapor.odenenFatura / this.maliRapor.toplamFatura) * 100);
  }
}
