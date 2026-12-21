import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TrNumberInputDirective } from '../../core/directives/tr-number-input.directive';
import {
  StokService,
  StokKalemi,
  StokHareketi,
  Tedarikci,
  TalepFormu,
  TalepKalemi,
} from '../../services/stok.service';

@Component({
  selector: 'app-stok-yonetimi',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatIconModule,
    MatTabsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatBadgeModule,
    MatDividerModule,
    MatExpansionModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatDialogModule,
    MatProgressBarModule,
    MatSnackBarModule,
    TrNumberInputDirective,
  ],
  templateUrl: './stok-yonetimi.component.html',
  styleUrls: ['./stok-yonetimi.component.css']
})
export class StokYonetimiComponent implements OnInit {
  // Veriler
  stokKalemleri: StokKalemi[] = [];
  filteredStokKalemleri: StokKalemi[] = [];
  stokHareketleri: StokHareketi[] = [];
  tedarikciler: Tedarikci[] = [];
  talepFormlari: TalepFormu[] = [];
  bekleyenTalepler: TalepFormu[] = [];
  kritikStoklar: StokKalemi[] = [];
  
  // Formlar
  stokForm!: FormGroup;
  hareketForm!: FormGroup;
  tedarikciForm!: FormGroup;
  talepForm!: FormGroup;
  aramaForm!: FormGroup;
  
  // Tablo kolonları
  stokColumns = ['kod', 'ad', 'kategori', 'stokMiktari', 'birimFiyat', 'durum', 'islemler'];
  hareketColumns = ['tarih', 'stokKalemi', 'hareketTipi', 'miktar', 'kullanici', 'islemler'];
  tedarikciColumns = ['kod', 'unvan', 'yetkiliKisi', 'telefon', 'durum', 'islemler'];
  talepColumns = ['departman', 'talepEden', 'talepTarihi', 'durum', 'islemler'];
  
  // Seçenekler
  kategoriler = ['İlaç', 'Tıbbi Malzeme', 'Laboratuvar', 'Radyoloji', 'Temizlik', 'Kırtasiye', 'Teknik'];
  birimler = ['Adet', 'Kutu', 'Şişe', 'Paket', 'Kg', 'Litre', 'Metre'];
  hareketTipleri = ['Giriş', 'Çıkış', 'Transfer', 'Sayım'];
  departmanlar = ['Poliklinik', 'Laboratuvar', 'Radyoloji', 'İdari İşler', 'Mali İşler', 'Temizlik'];
  
  selectedTab = 0;
  editingStokId: string | null = null;

  constructor(
    private fb: FormBuilder,
    private stokService: StokService,
    private snackBar: MatSnackBar
  ) {
    this.createForms();
  }

  ngOnInit() {
    console.log('Stok Yönetimi modülü yüklendi');
    this.loadMockData();
  }

  createForms() {
    this.stokForm = this.fb.group({
      kod: ['', Validators.required],
      ad: ['', Validators.required],
      kategori: ['', Validators.required],
      marka: [''],
      model: [''],
      birim: ['', Validators.required],
      stokMiktari: [0, [Validators.required, Validators.min(0)]],
      minStokSeviyesi: [0, [Validators.required, Validators.min(0)]],
      maxStokSeviyesi: [0, [Validators.required, Validators.min(0)]],
      birimFiyat: [0, [Validators.required, Validators.min(0)]],
      sonKullanmaTarihi: [''],
      tedarikci: ['', Validators.required],
      rafNo: [''],
      aciklama: ['']
    });

    this.hareketForm = this.fb.group({
      stokKalemiId: ['', Validators.required],
      hareketTipi: ['', Validators.required],
      miktar: [0, [Validators.required, Validators.min(0.01)]],
      birimFiyat: [0, [Validators.min(0)]],
      aciklama: [''],
      belgeNo: ['']
    });

    this.tedarikciForm = this.fb.group({
      kod: ['', Validators.required],
      unvan: ['', Validators.required],
      yetkiliKisi: ['', Validators.required],
      telefon: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      adres: ['', Validators.required],
      vergiNo: ['', Validators.required]
    });

    this.talepForm = this.fb.group({
      departman: ['', Validators.required],
      talepEden: ['', Validators.required],
      aciklama: ['']
    });

    this.aramaForm = this.fb.group({
      aramaTerimi: [''],
      kategori: [''],
      durum: [''],
      tedarikci: ['']
    });
  }

  loadMockData() {
    this.stokService.getTedarikciler().subscribe((tedarikciler) => {
      this.tedarikciler = tedarikciler;
    });
    this.stokService.getStokKalemleri().subscribe((kalemler) => {
      this.stokKalemleri = kalemler;
      this.filteredStokKalemleri = [...kalemler];
      this.kritikStoklar = kalemler.filter((stok) => stok.stokMiktari <= stok.minStokSeviyesi);
      this.updateStokDurumlari();
    });
    this.stokService.getStokHareketleri().subscribe((hareketler) => {
      this.stokHareketleri = hareketler;
    });
    this.stokService.getTalepFormlari().subscribe((talepler) => {
      this.talepFormlari = talepler;
      this.bekleyenTalepler = talepler.filter((talep) => talep.durum === 'Bekliyor');
    });
  }

  updateStokDurumlari() {
    this.stokKalemleri.forEach(stok => {
      if (stok.stokMiktari <= stok.minStokSeviyesi) {
        stok.durum = 'Kritik';
      } else {
        stok.durum = 'Aktif';
      }
      stok.toplamDeger = stok.stokMiktari * stok.birimFiyat;
    });
    this.kritikStoklar = this.stokKalemleri.filter(stok => stok.durum === 'Kritik');
  }

  // Stok işlemleri (merkezi StokService üzerinden)
  stokEkle() {
    if (!this.stokForm.valid) return;
    const obs$ = this.editingStokId
      ? this.stokService.stokGuncelle(this.editingStokId, this.stokForm.value)
      : this.stokService.stokEkle(this.stokForm.value);

    obs$.subscribe({
      next: () => {
        const wasEdit = Boolean(this.editingStokId);
        this.editingStokId = null;
        this.stokForm.reset();
        this.loadMockData();
        this.snackBar.open(wasEdit ? 'Stok kalemi güncellendi.' : 'Yeni stok kalemi eklendi.', 'Tamam', { duration: 3000 });
      },
      error: (err) => {
        this.snackBar.open(err?.message || 'Stok kaydı başarısız.', 'Tamam', { duration: 4000 });
      },
    });
  }

  stokDuzenle(stok: StokKalemi) {
    this.editingStokId = stok.id;
    this.stokForm.patchValue(stok);
  }

  stokSil(id: string) {
    this.stokService.stokGuncelle(id, { durum: 'Pasif' }).subscribe({
      next: () => {
        this.loadMockData();
        this.snackBar.open('Stok kalemi pasif duruma alındı.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'İşlem başarısız.', 'Tamam', { duration: 3500 }),
    });
  }

  // Stok hareket işlemleri
  stokHareketiEkle() {
    if (!this.hareketForm.valid) return;
    const formValue = this.hareketForm.value;
    this.stokService
      .stokHareketiEkle({
        stokKalemiId: formValue.stokKalemiId,
        hareketTipi: formValue.hareketTipi,
        miktar: Number(formValue.miktar),
        aciklama: formValue.aciklama,
        belgeNo: formValue.belgeNo,
      })
      .subscribe({
        next: () => {
          this.hareketForm.reset();
          this.loadMockData();
          this.snackBar.open('Stok hareketi kaydedildi.', 'Tamam', { duration: 3000 });
        },
        error: (err) => {
          this.snackBar.open(err?.message || 'Stok hareketi engellendi.', 'Tamam', { duration: 4000 });
        },
      });
  }

  // Tedarikci işlemleri
  tedarikciEkle() {
    if (!this.tedarikciForm.valid) return;
    this.stokService.tedarikciEkle(this.tedarikciForm.value).subscribe({
      next: () => {
        this.tedarikciForm.reset();
        this.loadMockData();
        this.snackBar.open('Tedarikçi eklendi.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'Tedarikçi eklenemedi.', 'Tamam', { duration: 3500 }),
    });
  }

  tedarikciDuzenle(tedarikci: Tedarikci) {
    this.tedarikciForm.patchValue(tedarikci);
  }

  tedarikciSil(id: string) {
    this.tedarikciler = this.tedarikciler.filter((t) => t.id !== id);
  }

  // Talep işlemleri
  talepOlustur() {
    if (!this.talepForm.valid) return;
    const v = this.talepForm.value;
    const defaultItem = this.stokKalemleri[0];
    this.stokService
      .talepOlustur({
        departman: v.departman,
        aciklama: v.aciklama || '',
        kalemleri: defaultItem
          ? [{ stokKalemiId: defaultItem.id, stokKalemiAdi: defaultItem.ad, talipMiktari: 1, birim: defaultItem.birim, aciklama: v.aciklama || '' }]
          : [],
      })
      .subscribe({
        next: () => {
          this.talepForm.reset();
          this.loadMockData();
          this.snackBar.open('Stok talebi oluşturuldu.', 'Tamam', { duration: 3000 });
        },
        error: (err) => this.snackBar.open(err?.message || 'Talep oluşturulamadı.', 'Tamam', { duration: 3500 }),
      });
  }

  talepOnayla(id: string) {
    this.stokService.talepDurumGuncelle(id, 'Onaylandı').subscribe(() => {
      this.loadMockData();
      this.snackBar.open('Talep onaylandı.', 'Tamam', { duration: 2500 });
    });
  }

  talepReddet(id: string) {
    this.stokService.talepDurumGuncelle(id, 'Reddedildi').subscribe(() => {
      this.loadMockData();
      this.snackBar.open('Talep reddedildi.', 'Tamam', { duration: 2500 });
    });
  }

  // Arama ve filtreleme
  stokAra() {
    const { aramaTerimi, kategori, durum, tedarikci } = this.aramaForm.value;
    
    this.filteredStokKalemleri = this.stokKalemleri.filter(stok => {
      const aramaUygun = !aramaTerimi || 
        stok.ad.toLowerCase().includes(aramaTerimi.toLowerCase()) ||
        stok.kod.toLowerCase().includes(aramaTerimi.toLowerCase());
      
      const kategoriUygun = !kategori || stok.kategori === kategori;
      const durumUygun = !durum || stok.durum === durum;
      const tedarikciUygun = !tedarikci || stok.tedarikci === tedarikci;
      
      return aramaUygun && kategoriUygun && durumUygun && tedarikciUygun;
    });
  }

  aramaTemizle() {
    this.aramaForm.reset();
    this.filteredStokKalemleri = [...this.stokKalemleri];
  }

  // Yardımcı fonksiyonlar
  getDurumClass(durum: string): string {
    switch (durum) {
      case 'Aktif': return 'aktif-chip';
      case 'Kritik': return 'kritik-chip';
      case 'Pasif': return 'pasif-chip';
      default: return '';
    }
  }

  getTalepDurumClass(durum: string): string {
    switch (durum) {
      case 'Bekliyor': return 'bekliyor-chip';
      case 'Onaylandı': return 'onaylandi-chip';
      case 'Reddedildi': return 'reddedildi-chip';
      case 'Tamamlandı': return 'tamamlandi-chip';
      default: return '';
    }
  }

  getStokSeviyeClass(stok: StokKalemi): string {
    const yuzde = (stok.stokMiktari / stok.maxStokSeviyesi) * 100;
    if (yuzde <= 25) return 'kritik-seviye';
    if (yuzde <= 50) return 'dusuk-seviye';
    if (yuzde <= 75) return 'orta-seviye';
    return 'yuksek-seviye';
  }

  getStokSeviyeYuzde(stok: StokKalemi): number {
    return (stok.stokMiktari / stok.maxStokSeviyesi) * 100;
  }
}
