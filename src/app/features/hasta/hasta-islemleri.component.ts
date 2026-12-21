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

import { Hasta } from '../../models/hasta.model';
import { HastaService } from './hasta.service';

@Component({
  selector: 'app-hasta-islemleri',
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
    MatTooltipModule
  ],
  templateUrl: './hasta-islemleri.component.html',
  styleUrls: ['./hasta-islemleri.component.scss']
})
export class HastaIslemleriComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  hastaForm: FormGroup;
  aramaMetni = '';
  aramaSonuclari: Hasta[] = [];
  hastalar: Hasta[] = [];
  dataSource = new MatTableDataSource<Hasta>([]);
  displayedColumns: string[] = ['tcKimlik', 'adSoyad', 'yas', 'telefon', 'kanGrubu', 'kayitTarihi', 'durum', 'actions'];
  isLoading = false;
  selectedTab = 0;
  seciliHasta: Hasta | null = null;
  detayModalAcik = false;
  istatistikler: any = {
    toplamHasta: 0,
    aktifHasta: 0,
    erkekHasta: 0,
    kadinHasta: 0
  };

  constructor(
    private fb: FormBuilder,
    private hastaService: HastaService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    this.hastaForm = this.createForm();
  }

  ngOnInit() {
    this.loadHastalar();
    this.loadIstatistikler();
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  createForm(): FormGroup {
    return this.fb.group({
      tcKimlik: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
      ad: ['', Validators.required],
      soyad: ['', Validators.required],
      dogumTarihi: ['', Validators.required],
      cinsiyet: ['', Validators.required],
      telefon: ['', Validators.required],
      email: ['', Validators.email],
      adres: ['', Validators.required],
      kanGrubu: [''],
      dogumYeri: [''],
      babaAdi: [''],
      anaAdi: [''],
      meslek: [''],
      medeniDurum: ['Bekar'],
      uyruk: ['TC'],
      acilKisi: this.fb.group({
        ad: [''],
        telefon: [''],
        yakinlik: ['']
      }),
      sigortaBilgileri: this.fb.group({
        sigortaTuru: ['SGK'],
        sigortaNo: [''],
        aktif: [true]
      }),
      notlar: ['']
    });
  }

  loadHastalar() {
    this.hastaService.getTumHastalar().subscribe(hastalar => {
      this.hastalar = hastalar;
      this.dataSource.data = hastalar;
    });
  }

  loadIstatistikler() {
    this.hastaService.getHastaIstatistikleri().subscribe(stats => {
      this.istatistikler = stats;
    });
  }

  aramaYap() {
    if (this.aramaMetni.trim()) {
      this.hastaService.aramaYap(this.aramaMetni).subscribe(sonuclar => {
        this.aramaSonuclari = sonuclar;
      });
    } else {
      this.aramaSonuclari = [];
    }
  }

  aramaTemizle() {
    this.aramaMetni = '';
    this.aramaSonuclari = [];
  }

  tcKimlikKontrol() {
    const tcKimlik = this.hastaForm.get('tcKimlik')?.value;
    if (tcKimlik) {
      if (this.hastaService.tcKimlikNoKontrol(tcKimlik)) {
        // TC kontrolü başarılı, mevcut hasta var mı kontrol et
        this.hastaService.getHastaByTcNo(tcKimlik).subscribe(hasta => {
          if (hasta) {
            this.snackBar.open('Bu TC kimlik numarasında kayıtlı hasta bulundu!', 'Tamam', {
              duration: 3000,
              panelClass: ['warning-snackbar']
            });
          } else {
            this.snackBar.open('TC kimlik numarası geçerli', 'Tamam', {
              duration: 2000,
              panelClass: ['success-snackbar']
            });
          }
        });
      } else {
        this.snackBar.open('Geçersiz TC kimlik numarası!', 'Tamam', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    }
  }

  hastaKaydet() {
    if (this.hastaForm.valid) {
      this.isLoading = true;
      
      const hastaData = this.hastaForm.value;
      this.hastaService.hastaKaydet(hastaData).subscribe({
        next: (yeniHasta) => {
          this.snackBar.open('Hasta başarıyla kaydedildi!', 'Tamam', {
            duration: 3000,
            panelClass: ['success-snackbar']
          });
          this.formTemizle();
          this.loadHastalar();
          this.loadIstatistikler();
          this.isLoading = false;
        },
        error: (error) => {
          this.snackBar.open('Hasta kaydında hata oluştu!', 'Tamam', {
            duration: 3000,
            panelClass: ['error-snackbar']
          });
          this.isLoading = false;
        }
      });
    }
  }

  formTemizle() {
    this.hastaForm.reset();
    this.hastaForm.patchValue({
      medeniDurum: 'Bekar',
      uyruk: 'TC',
      acilKisi: { ad: '', telefon: '', yakinlik: '' },
      sigortaBilgileri: { sigortaTuru: 'SGK', sigortaNo: '', aktif: true }
    });
  }

  hastaDetay(hasta: Hasta) {
    this.hastaDetayGoster(hasta);
  }

  hastaGuncelle(hasta: Hasta) {
    this.hastaDuzenle(hasta);
  }

  hastaSil(hasta: Hasta) {
    if (confirm(`${hasta.ad} ${hasta.soyad} adlı hastayı silmek istediğinizden emin misiniz?`)) {
      this.hastaService.hastaSil(hasta.id).subscribe({
        next: (result) => {
          if (result) {
            this.snackBar.open('Hasta başarıyla silindi!', 'Tamam', {
              duration: 3000,
              panelClass: ['success-snackbar']
            });
            this.loadHastalar();
            this.loadIstatistikler();
          }
        },
        error: (error) => {
          this.snackBar.open('Hasta silinirken hata oluştu!', 'Tamam', {
            duration: 3000,
            panelClass: ['error-snackbar']
          });
        }
      });
    }
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  refreshList() {
    this.loadHastalar();
    this.snackBar.open('Liste yenilendi', 'Tamam', {
      duration: 2000
    });
  }

  exportList() {
    // CSV export işlemi
    const csvData = this.hastalar.map(hasta => ({
      'TC Kimlik': hasta.tcKimlik,
      'Ad': hasta.ad,
      'Soyad': hasta.soyad,
      'Doğum Tarihi': hasta.dogumTarihi.toLocaleDateString('tr-TR'),
      'Cinsiyet': hasta.cinsiyet,
      'Telefon': hasta.telefon,
      'E-posta': hasta.email,
      'Kan Grubu': hasta.kanGrubu,
      'Kayıt Tarihi': hasta.kayitTarihi?.toLocaleDateString('tr-TR'),
      'Durum': hasta.aktif ? 'Aktif' : 'Pasif'
    }));
    
    const sanitize = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return s.includes(';') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = 'TC Kimlik (Maskeli);Ad;Soyad;Doğum Tarihi;Cinsiyet;Telefon;Kan Grubu;Durum';
    const rows = this.hastalar.map((h) =>
      [
        this.hastaService.maskTc(h.tcKimlik),
        h.ad,
        h.soyad,
        new Date(h.dogumTarihi).toLocaleDateString('tr-TR'),
        h.cinsiyet,
        h.telefon || '',
        h.kanGrubu || '',
        h.aktif !== false ? 'Aktif' : 'Pasif',
      ]
        .map(sanitize)
        .join(';')
    );
    const blob = new Blob([`\uFEFF${[header, ...rows].join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hbys-hasta-listesi.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.snackBar.open('Hasta listesi CSV olarak indirildi.', 'Tamam', { duration: 2500 });
  }

  getYas(dogumTarihi: Date): number {
    const bugun = new Date();
    const dogum = new Date(dogumTarihi);
    let yas = bugun.getFullYear() - dogum.getFullYear();
    const ayFarki = bugun.getMonth() - dogum.getMonth();
    
    if (ayFarki < 0 || (ayFarki === 0 && bugun.getDate() < dogum.getDate())) {
      yas--;
    }
    
    return yas;
  }

  hastaDetayGoster(hasta: Hasta) {
    this.seciliHasta = hasta;
    this.detayModalAcik = true;
  }

  hastaDuzenle(hasta: Hasta) {
    this.seciliHasta = hasta;
    // Formu hasta bilgileriyle doldur
    this.hastaForm.patchValue({
      tcKimlik: hasta.tcKimlik,
      ad: hasta.ad,
      soyad: hasta.soyad,
      dogumTarihi: hasta.dogumTarihi,
      cinsiyet: hasta.cinsiyet,
      telefon: hasta.telefon,
      email: hasta.email,
      adres: typeof hasta.adres === 'string' ? hasta.adres : 
             hasta.adres ? `${hasta.adres.il}, ${hasta.adres.ilce}, ${hasta.adres.mahalle}` : '',
      kanGrubu: hasta.kanGrubu,
      medeniDurum: hasta.medeniDurum,
      meslek: hasta.meslek,
      acilKisiAdi: hasta.acilKisi?.ad,
      acilKisiTelefon: hasta.acilKisi?.telefon,
      acilKisiYakinlik: hasta.acilKisi?.yakinlik,
      sigortaTuru: hasta.sigortaBilgileri?.sigortaTuru,
      sigortaNo: hasta.sigortaBilgileri?.sigortaNo
    });
    this.selectedTab = 1; // Kayıt sekmesine geç
  }

  modalKapat() {
    this.detayModalAcik = false;
    this.seciliHasta = null;
  }
}
