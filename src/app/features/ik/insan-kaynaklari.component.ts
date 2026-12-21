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
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TrNumberInputDirective } from '../../core/directives/tr-number-input.directive';
import {
  InsanKaynaklariService,
  Personel,
  IzinTalebi,
  VardiyaPlani,
} from '../../services/insan-kaynaklari.service';

@Component({
  selector: 'app-insan-kaynaklari',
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
    MatSnackBarModule,
    TrNumberInputDirective,
  ],
  templateUrl: './insan-kaynaklari.component.html',
  styleUrls: ['./insan-kaynaklari.component.css']
})
export class InsanKaynaklariComponent implements OnInit {
  // Personel verileri
  personeller: Personel[] = [];
  filteredPersoneller: Personel[] = [];
  
  // İzin talepleri
  izinTalepleri: IzinTalebi[] = [];
  bekleyenIzinler: IzinTalebi[] = [];
  
  // Vardiya planları
  vardiyaPlanlari: VardiyaPlani[] = [];
  
  // Formlar
  personelForm!: FormGroup;
  izinForm!: FormGroup;
  vardiyaForm!: FormGroup;
  aramaForm!: FormGroup;
  
  // Tablo kolonları
  personelColumns = ['sicilNo', 'adSoyad', 'pozisyon', 'departman', 'telefon', 'durum', 'islemler'];
  izinColumns = ['personelAdi', 'izinTipi', 'tarihAraligi', 'gun', 'durum', 'islemler'];
  vardiyaColumns = ['personelAdi', 'tarih', 'vardiya', 'saatAraligi', 'islemler'];
  
  // Seçenekler
  pozisyonlar = ['Doktor', 'Hemşire', 'Teknisyen', 'İdari Personel', 'Güvenlik', 'Temizlik'];
  departmanlar = ['Poliklinik', 'Laboratuvar', 'Radyoloji', 'İdari İşler', 'Mali İşler', 'İnsan Kaynakları'];
  izinTipleri = ['Yıllık İzin', 'Hastalık İzni', 'Mazeret İzni', 'Doğum İzni', 'Babalık İzni'];
  vardiyaTipleri = ['Gündüz', 'Gece', 'Nöbet'];
  
  selectedTab = 0;
  editingPersonelId: string | null = null;

  constructor(
    private fb: FormBuilder,
    private ikService: InsanKaynaklariService,
    private snackBar: MatSnackBar
  ) {
    this.createForms();
  }

  ngOnInit() {
    this.loadMockData();
  }

  createForms() {
    this.personelForm = this.fb.group({
      tcKimlik: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
      ad: ['', Validators.required],
      soyad: ['', Validators.required],
      telefon: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      dogumTarihi: ['', Validators.required],
      cinsiyet: ['', Validators.required],
      adres: ['', Validators.required],
      pozisyon: ['', Validators.required],
      departman: ['', Validators.required],
      maas: ['', [Validators.required, Validators.min(0)]],
      iseBaslamaTarihi: ['', Validators.required],
      unvan: [''],
      deneyimYili: [0, [Validators.min(0)]]
    });

    this.izinForm = this.fb.group({
      personelId: ['', Validators.required],
      izinTipi: ['', Validators.required],
      baslangicTarihi: ['', Validators.required],
      bitisTarihi: ['', Validators.required],
      aciklama: ['']
    });

    this.vardiyaForm = this.fb.group({
      personelId: ['', Validators.required],
      tarih: ['', Validators.required],
      vardiya: ['', Validators.required],
      baslangicSaati: ['', Validators.required],
      bitisSaati: ['', Validators.required]
    });

    this.aramaForm = this.fb.group({
      aramaTerimi: [''],
      departman: [''],
      pozisyon: [''],
      durum: ['']
    });
  }

  loadMockData() {
    this.ikService.getPersoneller().subscribe((personeller) => {
      this.personeller = personeller;
      this.filteredPersoneller = [...personeller];
    });
    this.ikService.getIzinTalepleri().subscribe((izinler) => {
      this.izinTalepleri = izinler;
      this.bekleyenIzinler = izinler.filter((izin) => izin.durum === 'Bekliyor');
    });
    this.ikService.getVardiyaPlanlari().subscribe((vardiyalar) => {
      this.vardiyaPlanlari = vardiyalar;
    });
  }

  // Personel işlemleri (merkezi InsanKaynaklariService üzerinden)
  personelEkle() {
    if (!this.personelForm.valid) return;
    const val = this.personelForm.value;
    const obs$ = this.editingPersonelId
      ? this.ikService.personelGuncelle(this.editingPersonelId, val)
      : this.ikService.personelEkle({
          ...val,
          sicilNo: val.sicilNo || `HB${String(this.personeller.length + 1).padStart(3, '0')}`,
        });

    obs$.subscribe({
      next: () => {
        const wasEdit = Boolean(this.editingPersonelId);
        this.editingPersonelId = null;
        this.personelForm.reset();
        this.loadMockData();
        this.snackBar.open(wasEdit ? 'Personel güncellendi.' : 'Yeni personel eklendi.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'Personel kaydı başarısız.', 'Tamam', { duration: 4000 }),
    });
  }

  personelDuzenle(personel: Personel) {
    this.editingPersonelId = personel.id;
    this.personelForm.patchValue(personel);
  }

  personelSil(id: string) {
    this.ikService.personelGuncelle(id, { durum: 'Pasif' }).subscribe({
      next: () => {
        this.loadMockData();
        this.snackBar.open('Personel pasif duruma alındı.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'İşlem başarısız.', 'Tamam', { duration: 3500 }),
    });
  }

  // İzin işlemleri
  izinTalebiOlustur() {
    if (!this.izinForm.valid) return;
    this.ikService.izinTalebiEkle(this.izinForm.value).subscribe({
      next: () => {
        this.izinForm.reset();
        this.loadMockData();
        this.snackBar.open('İzin talebi oluşturuldu.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'İzin talebi geçersiz.', 'Tamam', { duration: 4000 }),
    });
  }

  izinOnayla(id: string) {
    this.ikService.izinDurumGuncelle(id, 'Onaylandı').subscribe(() => {
      this.loadMockData();
      this.snackBar.open('İzin onaylandı ve personel durumu güncellendi.', 'Tamam', { duration: 3000 });
    });
  }

  izinReddet(id: string) {
    this.ikService.izinDurumGuncelle(id, 'Reddedildi').subscribe(() => {
      this.loadMockData();
      this.snackBar.open('İzin talebi reddedildi.', 'Tamam', { duration: 3000 });
    });
  }

  // Vardiya işlemleri
  vardiyaEkle() {
    if (!this.vardiyaForm.valid) return;
    this.ikService.vardiyaEkle(this.vardiyaForm.value).subscribe({
      next: () => {
        this.vardiyaForm.reset();
        this.loadMockData();
        this.snackBar.open('Vardiya planı eklendi.', 'Tamam', { duration: 3000 });
      },
      error: (err) => this.snackBar.open(err?.message || 'Vardiya eklenemedi.', 'Tamam', { duration: 4000 }),
    });
  }

  vardiyaSil(id: string) {
    this.vardiyaPlanlari = this.vardiyaPlanlari.filter((v: VardiyaPlani) => v.id !== id);
  }

  // Arama ve filtreleme
  aramaTerimi = '';
  
  // Helper methods
  getAktifPersonelSayisi(): number {
    return this.personeller.filter(p => p.durum === 'Aktif').length;
  }
  personelAra() {
    const { aramaTerimi, departman, pozisyon, durum } = this.aramaForm.value;
    
    this.filteredPersoneller = this.personeller.filter(personel => {
      const aramaUygun = !aramaTerimi || 
        personel.ad.toLowerCase().includes(aramaTerimi.toLowerCase()) ||
        personel.soyad.toLowerCase().includes(aramaTerimi.toLowerCase()) ||
        personel.sicilNo.toLowerCase().includes(aramaTerimi.toLowerCase());
      
      const departmanUygun = !departman || personel.departman === departman;
      const pozisyonUygun = !pozisyon || personel.pozisyon === pozisyon;
      const durumUygun = !durum || personel.durum === durum;
      
      return aramaUygun && departmanUygun && pozisyonUygun && durumUygun;
    });
  }

  aramaTemizle() {
    this.aramaForm.reset();
    this.filteredPersoneller = [...this.personeller];
  }

  // Yardımcı fonksiyonlar
  getDurumClass(durum: string): string {
    switch (durum) {
      case 'Aktif': return 'aktif-chip';
      case 'İzinli': return 'izinli-chip';
      case 'Pasif': return 'pasif-chip';
      default: return '';
    }
  }

  getIzinDurumClass(durum: string): string {
    switch (durum) {
      case 'Bekliyor': return 'bekliyor-chip';
      case 'Onaylandı': return 'onaylandi-chip';
      case 'Reddedildi': return 'reddedildi-chip';
      default: return '';
    }
  }
}
