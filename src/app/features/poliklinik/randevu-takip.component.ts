import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatTableDataSource } from '@angular/material/table';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatBadgeModule } from '@angular/material/badge';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatStepperModule } from '@angular/material/stepper';

import { Randevu, Muayene, Poliklinik } from '../../models/randevu.model';
import { RandevuService } from './randevu.service';

@Component({
  selector: 'app-randevu-takip',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatTabsModule,
    MatCardModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatIconModule,
    MatToolbarModule,
    MatDialogModule,
    MatSnackBarModule,
    MatChipsModule,
    MatExpansionModule,
    MatCheckboxModule,
    MatBadgeModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatStepperModule
  ],
  templateUrl: './randevu-takip.component.html',
  styleUrls: ['./randevu-takip.component.scss']
})
export class RandevuTakipComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selectedTab = 0;
  aramaForm: FormGroup;
  aramaSonuclari: Randevu[] = [];
  aramaDataSource = new MatTableDataSource<Randevu>([]);
  randevuColumns: string[] = ['tarih', 'hasta', 'doktor', 'sikayet', 'durum', 'actions'];

  muayeneler: Muayene[] = [];
  filtrelenenMuayeneler: Muayene[] = [];
  muayeneFiltre = {
    hastaTc: '',
    hastaAdi: ''
  };

  gunlukRandevular: Randevu[] = [];
  gunlukDataSource = new MatTableDataSource<Randevu>([]);
  gunlukColumns: string[] = ['saat', 'hasta', 'doktor', 'tur', 'oncelik', 'durum', 'actions'];
  seciliTarih: Date = new Date();

  poliklinikler: Poliklinik[] = [];
  isLoading = false;
  istatistikler: any = {
    toplamRandevu: 0,
    bugunkuRandevu: 0,
    bekleyenRandevu: 0,
    tamamlananRandevu: 0,
    iptalRandevu: 0,
    toplamMuayene: 0
  };

  constructor(
    private fb: FormBuilder,
    private randevuService: RandevuService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    this.aramaForm = this.createAramaForm();
  }

  ngOnInit() {
    this.loadPoliklinikler();
    this.loadIstatistikler();
    this.tumMuayeneleriYukle();
    this.gunlukRandevulariYukle();
  }

  createAramaForm(): FormGroup {
    return this.fb.group({
      hastaTcKimlik: [''],
      hastaAdi: [''],
      doktorAdi: [''],
      poliklinikId: [''],
      durum: [''],
      baslangicTarihi: [''],
      bitisTarihi: ['']
    });
  }

  loadPoliklinikler() {
    this.randevuService.getPoliklinikler().subscribe(
      (data: Poliklinik[]) => this.poliklinikler = data
    );
  }

  loadIstatistikler() {
    this.randevuService.getRandevuIstatistikleri().subscribe(
      (data: any) => this.istatistikler = data
    );
  }

  randevuAra() {
    this.isLoading = true;
    const kriterler = this.aramaForm.value;
    
    this.randevuService.randevuAra(kriterler).subscribe(
      (data: Randevu[]) => {
        this.aramaSonuclari = data;
        this.aramaDataSource.data = data;
        this.isLoading = false;
        
        this.snackBar.open(`${data.length} randevu bulundu`, 'Tamam', {
          duration: 2000
        });
      },
      (error: any) => {
        this.isLoading = false;
        this.snackBar.open('Arama sırasında hata oluştu', 'Tamam', {
          duration: 3000
        });
      }
    );
  }

  aramaFormTemizle() {
    this.aramaForm.reset();
    this.aramaSonuclari = [];
    this.aramaDataSource.data = [];
  }

  tumMuayeneleriYukle() {
    this.randevuService.getMuayeneler().subscribe(
      (data: Muayene[]) => {
        this.muayeneler = data;
        this.filtrelenenMuayeneler = data;
      }
    );
  }

  muayeneAra() {
    let sonuclar = [...this.muayeneler];

    if (this.muayeneFiltre.hastaTc) {
      sonuclar = sonuclar.filter(m => 
        m.hastaTcKimlik.includes(this.muayeneFiltre.hastaTc)
      );
    }

    if (this.muayeneFiltre.hastaAdi) {
      const arama = this.muayeneFiltre.hastaAdi.toLowerCase();
      sonuclar = sonuclar.filter(m => 
        m.hastaAdi.toLowerCase().includes(arama) || 
        m.hastaSoyadi.toLowerCase().includes(arama)
      );
    }

    this.filtrelenenMuayeneler = sonuclar;
  }

  gunlukRandevulariYukle() {
    this.randevuService.getRandevularByTarih(this.seciliTarih).subscribe(
      (data: Randevu[]) => {
        this.gunlukRandevular = data.sort((a: Randevu, b: Randevu) => 
          a.randevuSaati.localeCompare(b.randevuSaati)
        );
        this.gunlukDataSource.data = this.gunlukRandevular;
      }
    );
  }

  getBekleyenSayisi(): number {
    return this.gunlukRandevular.filter(r => r.durum === 'Bekliyor').length;
  }

  getTamamlananSayisi(): number {
    return this.gunlukRandevular.filter(r => r.durum === 'Tamamlandı').length;
  }

  randevuDetayGoster(randevu: Randevu) {
    // Randevu detay modalı göster
    this.snackBar.open('Randevu detayları gösteriliyor...', 'Tamam', {
      duration: 2000
    });
  }

  randevuDuzenle(randevu: Randevu) {
    // Randevu düzenleme modalı göster
    this.snackBar.open('Randevu düzenleme özelliği yakında...', 'Tamam', {
      duration: 2000
    });
  }

  randevuIptal(randevu: Randevu) {
    if (confirm('Randevuyu iptal etmek istediğinizden emin misiniz?')) {
      this.randevuService.randevuIptal(randevu.id, 'Kullanıcı tarafından iptal edildi').subscribe(
        (success: boolean) => {
          if (success) {
            this.snackBar.open('Randevu iptal edildi', 'Tamam', {
              duration: 2000
            });
            this.randevuAra(); // Listeyi yenile
            this.loadIstatistikler();
          }
        }
      );
    }
  }

  randevuDurumGuncelle(randevu: Randevu, yeniDurum: string) {
    this.randevuService.randevuGuncelle(randevu.id, { durum: yeniDurum as any }).subscribe(
      (updatedRandevu: Randevu) => {
        this.snackBar.open(`Randevu durumu "${yeniDurum}" olarak güncellendi`, 'Tamam', {
          duration: 2000
        });
        this.gunlukRandevulariYukle();
        this.loadIstatistikler();
      }
    );
  }

  muayeneBaslat(randevu: Randevu) {
    // Muayene ekranına yönlendir
    this.snackBar.open('Muayene ekranı açılıyor...', 'Tamam', {
      duration: 2000
    });
  }

  muayeneRaporu(muayene: Muayene) {
    // Muayene raporunu yazdır
    this.snackBar.open('Rapor yazdırılıyor...', 'Tamam', {
      duration: 2000
    });
  }

  muayeneDuzenle(muayene: Muayene) {
    // Muayene düzenleme ekranı
    this.snackBar.open('Muayene düzenleme özelliği yakında...', 'Tamam', {
      duration: 2000
    });
  }
}
