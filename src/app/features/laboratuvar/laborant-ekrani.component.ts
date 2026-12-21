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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { LabService } from './lab.service';
import { LabIslem, LabDeger } from '../../models/laboratuvar.model';

@Component({
  selector: 'app-laborant-ekrani',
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
    MatCheckboxModule,
    MatSnackBarModule
  ],
  templateUrl: './laborant-ekrani.component.html',
  styleUrls: ['./laborant-ekrani.component.scss']
})
export class LaborantEkraniComponent implements OnInit {
  bekleyenIslemler: LabIslem[] = [];
  filteredIslemler: LabIslem[] = [];
  selectedIslem: LabIslem | null = null;
  selectedDurum: string = '';
  selectedOncelik: string = '';

  testParametreleri: any[] = [];
  sonucDegerleri: LabDeger[] = [];
  laborantYorumu: string = '';
  kritikDegerler: string[] = [];
  sonucKaydedildi: boolean = false;
  mevcutSonuc: any = null;

  constructor(
    private labService: LabService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadIslemler();
  }

  loadIslemler(): void {
    this.labService.getBekleyenIslemler().subscribe(islemler => {
      this.bekleyenIslemler = islemler;
      this.filteredIslemler = islemler;
      this.cdr.markForCheck();
    });
  }

  filterIslemler(): void {
    let filtered = this.bekleyenIslemler;

    if (this.selectedDurum) {
      filtered = filtered.filter(i => i.durum === this.selectedDurum);
    }

    if (this.selectedOncelik) {
      filtered = filtered.filter(i => i.oncelik === this.selectedOncelik);
    }

    this.filteredIslemler = filtered;
  }

  selectIslem(islem: LabIslem): void {
    this.selectedIslem = islem;
    this.labService.selectIslem(islem);
    this.loadTestParametreleri();
    this.resetSonucForm();
    
    // Mevcut sonuçları yükle
    this.loadMevcutSonuc();
  }

  loadTestParametreleri(): void {
    if (!this.selectedIslem) return;

    this.testParametreleri = this.labService.getTestParametreleri(this.selectedIslem.testAdi);
    this.sonucDegerleri = this.testParametreleri.map(param => ({
      parametre: param.parametre,
      deger: '',
      birim: param.birim,
      referansMin: param.referansMin,
      referansMax: param.referansMax,
      durum: 'Normal',
      not: ''
    }));
  }

  loadMevcutSonuc(): void {
    // Mock mevcut sonuç - gerçek uygulamada service'den gelecek
    this.mevcutSonuc = null;
  }

  updateDurum(): void {
    if (!this.selectedIslem) return;

    this.labService.updateIslemDurum(this.selectedIslem.id, this.selectedIslem.durum)
      .subscribe(success => {
        if (success) {
          this.snackBar.open('İşlem durumu güncellendi', 'Tamam', {
            duration: 3000,
            panelClass: ['success-snackbar']
          });
        }
      });
  }

  hesaplaDurum(index: number): void {
    const deger = this.sonucDegerleri[index];
    const numericValue = parseFloat(deger.deger as string);
    
    if (isNaN(numericValue)) {
      deger.durum = 'Normal';
      return;
    }

    if (numericValue < deger.referansMin!) {
      deger.durum = 'Düşük';
      if (numericValue < deger.referansMin! * 0.5) {
        deger.durum = 'Kritik';
      }
    } else if (numericValue > deger.referansMax!) {
      deger.durum = 'Yüksek';
      if (numericValue > deger.referansMax! * 2) {
        deger.durum = 'Kritik';
      }
    } else {
      deger.durum = 'Normal';
    }

    this.updateKritikDegerler();
  }

  updateKritikDegerler(): void {
    this.kritikDegerler = this.sonucDegerleri
      .filter(d => d.durum === 'Kritik')
      .map(d => `${d.parametre}: ${d.deger} ${d.birim}`);
  }

  kaydetSonuc(): void {
    if (!this.selectedIslem) return;

    const sonucData = {
      sonuclar: this.sonucDegerleri,
      doktorYorumu: this.laborantYorumu,
      kritikDegerler: this.kritikDegerler
    };

    this.labService.saveSonuc(this.selectedIslem.id, sonucData)
      .subscribe(sonuc => {
        this.sonucKaydedildi = true;
        this.mevcutSonuc = sonuc;
        
        this.snackBar.open('Sonuçlar başarıyla kaydedildi', 'Tamam', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
      });
  }

  onaylaSonuc(): void {
    if (!this.mevcutSonuc) return;

    this.labService.onaylaServic(this.mevcutSonuc.id)
      .subscribe(success => {
        if (success) {
          this.mevcutSonuc.durum = 'Onaylandı';
          
          this.snackBar.open('Sonuçlar onaylandı ve doktora gönderildi', 'Tamam', {
            duration: 3000,
            panelClass: ['success-snackbar']
          });
        }
      });
  }

  resetSonucForm(): void {
    this.laborantYorumu = '';
    this.kritikDegerler = [];
    this.sonucKaydedildi = false;
  }

  getOncelikClass(oncelik: string): string {
    return `oncelik-${oncelik.toLowerCase().replace(' ', '-')}`;
  }

  getDurumClass(durum: string): string {
    return `durum-${durum.toLowerCase().replace(' ', '-')}`;
  }

  getDegerDurumClass(durum: string): string {
    return `deger-${durum.toLowerCase()}`;
  }

  getSonucDurumClass(durum: string): string {
    return `sonuc-${durum.toLowerCase().replace(' ', '-')}`;
  }
}
