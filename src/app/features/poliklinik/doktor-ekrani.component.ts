import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PoliklinikService } from '../../services/poliklinik.service';
import { Randevu } from '../../models/muayene.model';
import { Hasta } from '../../models/hasta.model';

@Component({
  selector: 'app-doktor-ekrani',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatTabsModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule,
    MatTableModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="doktor-workspace">
      <header class="compact-header">
        <div class="title-group">
          <h1>Poliklinik — Doktor Çalışma Alanı</h1>
          <p>Günlük hasta sırası, zaman çizelgesi ve muayene yönetimi</p>
        </div>

        <div class="header-controls">
          <div class="kpi-pills" aria-label="Günlük randevu özeti">
            <span class="kpi-pill">Toplam <strong>{{ randevular.length }}</strong></span>
            <span class="kpi-pill">Bekleyen <strong>{{ countByStatus('Bekliyor') }}</strong></span>
            <span class="kpi-pill">Muayenede <strong>{{ countByStatus('Başladı') }}</strong></span>
            <span class="kpi-pill">Tamamlanan <strong>{{ countByStatus('Tamamlandı') }}</strong></span>
          </div>

          <button mat-stroked-button type="button" (click)="maskPii = !maskPii">
            <mat-icon>{{ maskPii ? 'visibility' : 'visibility_off' }}</mat-icon>
            {{ maskPii ? 'Kimlik Göster' : 'Kimlik Maskele' }}
          </button>
        </div>
      </header>

      <section class="hbys-card timeline-card" aria-label="Günlük zaman çizelgesi">
        <div class="section-label">
          <mat-icon>schedule</mat-icon>
          <span>Günlük Zaman Çizelgesi</span>
        </div>
        <div class="timeline-track">
          @for (randevu of randevular; track randevu.id) {
            <div
              class="timeline-slot"
              [class.selected]="selectedRandevu?.id === randevu.id"
              (click)="selectRandevu(randevu)"
              role="button"
              tabindex="0"
              (keydown.enter)="selectRandevu(randevu)"
            >
              <span class="slot-time">{{ randevu.saat }}</span>
              <span class="slot-name">{{ randevu.hasta.ad }} {{ randevu.hasta.soyad }}</span>
              <span class="hbys-badge" [ngClass]="getDurumBadgeClass(randevu.durum)">{{ randevu.durum }}</span>
            </div>
          }
        </div>
      </section>

      <div class="split-grid">
        <section class="hbys-card">
          <div class="panel-toolbar">
            <div class="panel-title">
              <mat-icon>groups</mat-icon>
              <span>Günlük Hasta Sırası</span>
            </div>
            <span class="hbys-badge hbys-badge--teal">{{ filteredRandevular.length }} kayıt</span>
          </div>

          <div class="table-filters">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Hasta Ara</mat-label>
              <input
                matInput
                [(ngModel)]="searchQuery"
                (ngModelChange)="filterRandevular()"
                placeholder="Ad, soyad veya TC..."
              />
              <mat-icon matSuffix>search</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Durum</mat-label>
              <mat-select [(value)]="selectedDurum" (selectionChange)="filterRandevular()">
                <mat-option value="">Tümü</mat-option>
                <mat-option value="Bekliyor">Bekliyor</mat-option>
                <mat-option value="Başladı">Başladı</mat-option>
                <mat-option value="Tamamlandı">Tamamlandı</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <div class="table-wrap">
            <table mat-table [dataSource]="filteredRandevular" class="queue-table">
              <ng-container matColumnDef="saat">
                <th mat-header-cell *matHeaderCellDef>Saat</th>
                <td mat-cell *matCellDef="let r"><strong>{{ r.saat }}</strong></td>
              </ng-container>

              <ng-container matColumnDef="hasta">
                <th mat-header-cell *matHeaderCellDef>Hasta</th>
                <td mat-cell *matCellDef="let r">
                  <div class="cell-primary">{{ r.hasta.ad }} {{ r.hasta.soyad }}</div>
                  <div class="cell-sub">{{ displayTc(r.hasta.tcKimlik) }}</div>
                </td>
              </ng-container>

              <ng-container matColumnDef="tip">
                <th mat-header-cell *matHeaderCellDef>İşlem Tipi</th>
                <td mat-cell *matCellDef="let r">{{ r.tip }}</td>
              </ng-container>

              <ng-container matColumnDef="durum">
                <th mat-header-cell *matHeaderCellDef>Durum</th>
                <td mat-cell *matCellDef="let r">
                  <span class="hbys-badge" [ngClass]="getDurumBadgeClass(r.durum)">{{ r.durum }}</span>
                </td>
              </ng-container>

              <ng-container matColumnDef="islem">
                <th mat-header-cell *matHeaderCellDef></th>
                <td mat-cell *matCellDef="let r">
                  <button mat-button type="button" (click)="selectRandevu(r); $event.stopPropagation()">
                    {{ selectedRandevu?.id === r.id ? 'Seçili' : 'Aç' }}
                  </button>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr
                mat-row
                *matRowDef="let row; columns: displayedColumns"
                class="queue-row"
                [class.selected-row]="selectedRandevu?.id === row.id"
                (click)="selectRandevu(row)"
              ></tr>
            </table>
          </div>
        </section>

        @if (selectedHasta) {
          <section class="hbys-card">
            <div class="patient-head">
              <div>
                <h2>{{ selectedHasta.ad }} {{ selectedHasta.soyad }}</h2>
                <div class="patient-meta">
                  <span>TC: {{ displayTc(selectedHasta.tcKimlik) }}</span>
                  <span>{{ getYas(selectedHasta.dogumTarihi) }} yaş • {{ selectedHasta.cinsiyet }}</span>
                  <span>Kan: {{ selectedHasta.kanGrubu || '-' }}</span>
                </div>
              </div>
              @if (selectedHasta.alerjiler?.length || selectedHasta.kronikHastaliklar?.length) {
                <div class="alert-row">
                  @for (alerji of selectedHasta.alerjiler; track alerji) {
                    <span class="hbys-badge hbys-badge--danger">Alerji: {{ alerji }}</span>
                  }
                  @for (hastalik of selectedHasta.kronikHastaliklar; track hastalik) {
                    <span class="hbys-badge hbys-badge--warn">{{ hastalik }}</span>
                  }
                </div>
              }
            </div>

            <mat-tab-group [(selectedIndex)]="selectedTabIndex">
              <mat-tab label="Özet">
                <div class="tab-body">
                  <div class="summary-grid">
                    <div class="summary-item">
                      <span>Randevu Saati</span>
                      <strong>{{ selectedRandevu?.saat || '-' }}</strong>
                    </div>
                    <div class="summary-item">
                      <span>Randevu Tipi</span>
                      <strong>{{ selectedRandevu?.tip || '-' }}</strong>
                    </div>
                    <div class="summary-item">
                      <span>Poliklinik / Oda</span>
                      <strong>{{ selectedRandevu?.departman || '-' }} • Oda {{ selectedRandevu?.oda || '-' }}</strong>
                    </div>
                    <div class="summary-item">
                      <span>Telefon</span>
                      <strong>{{ displayPhone(selectedHasta.telefon) }}</strong>
                    </div>
                  </div>
                  <div class="form-actions">
                    <button mat-raised-button type="button" class="btn-teal" (click)="selectedTabIndex = 1">
                      <mat-icon>edit_note</mat-icon>
                      Muayeneye Geç
                    </button>
                    <button mat-stroked-button type="button" (click)="selectedTabIndex = 2">
                      <mat-icon>science</mat-icon>
                      Tetkikler
                    </button>
                  </div>
                </div>
              </mat-tab>

              <mat-tab label="Muayene">
                <div class="tab-body">
                  <form #muayeneForm="ngForm" (ngSubmit)="saveMuayene()" class="compact-form">
                    <mat-form-field appearance="outline" class="span-2" subscriptSizing="dynamic">
                      <mat-label>Hastanın Şikayeti</mat-label>
                      <textarea matInput [(ngModel)]="muayeneData.sikayet" name="sikayet" rows="2"></textarea>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="span-2" subscriptSizing="dynamic">
                      <mat-label>Fizik Muayene Bulguları</mat-label>
                      <textarea matInput [(ngModel)]="muayeneData.fizikMuayene" name="fizikMuayene" rows="2"></textarea>
                    </mat-form-field>

                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>Ön Tanı</mat-label>
                      <mat-select [(ngModel)]="muayeneData.tani" name="tani" multiple>
                        <mat-option value="Hipertansiyon">Hipertansiyon</mat-option>
                        <mat-option value="Diyabet">Diyabet</mat-option>
                        <mat-option value="Üst Solunum Yolu Enfeksiyonu">ÜSYE</mat-option>
                        <mat-option value="Gastrit">Gastrit</mat-option>
                        <mat-option value="Migren">Migren</mat-option>
                        <mat-option value="Anemi">Anemi</mat-option>
                      </mat-select>
                    </mat-form-field>

                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>Kontrol Tarihi</mat-label>
                      <input matInput [matDatepicker]="picker" [(ngModel)]="muayeneData.kontrolTarihi" name="kontrolTarihi">
                      <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
                      <mat-datepicker #picker></mat-datepicker>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="span-2" subscriptSizing="dynamic">
                      <mat-label>Tedavi Planı</mat-label>
                      <textarea matInput [(ngModel)]="muayeneData.tedavi" name="tedavi" rows="2"></textarea>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="span-2" subscriptSizing="dynamic">
                      <mat-label>Ek Notlar</mat-label>
                      <textarea matInput [(ngModel)]="muayeneData.notlar" name="notlar" rows="2"></textarea>
                    </mat-form-field>

                    <div class="form-actions span-2">
                      <button mat-raised-button type="submit" class="btn-teal">
                        <mat-icon>save</mat-icon>
                        Muayeneyi Kaydet
                      </button>
                      <button mat-stroked-button type="button" (click)="selectedTabIndex = 2">
                        <mat-icon>assignment</mat-icon>
                        İstem Yaz
                      </button>
                    </div>
                  </form>
                </div>
              </mat-tab>

              <mat-tab label="Tetkikler">
                <div class="tab-body">
                  <div class="istem-grid">
                    @for (kategori of istemKategorileri; track kategori.name) {
                      <div class="kategori-box">
                        <div class="kategori-title">{{ kategori.name }}</div>
                        <div class="test-list">
                          @for (test of kategori.testler; track test) {
                            <mat-checkbox
                              (change)="toggleTest(test, $event.checked)"
                              [checked]="selectedTests.includes(test)"
                            >
                              {{ test }}
                            </mat-checkbox>
                          }
                        </div>
                      </div>
                    }
                  </div>

                  @if (selectedTests.length > 0) {
                    <div class="selected-box">
                      <strong>Seçilen Tetkikler ({{ selectedTests.length }})</strong>
                      <mat-chip-set>
                        @for (test of selectedTests; track test) {
                          <mat-chip (removed)="removeTest(test)">
                            {{ test }}
                            <mat-icon matChipRemove>cancel</mat-icon>
                          </mat-chip>
                        }
                      </mat-chip-set>
                      <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                        <mat-label>Doktor Notu</mat-label>
                        <textarea matInput [(ngModel)]="istemNotu" rows="2"></textarea>
                      </mat-form-field>
                      <mat-checkbox [(ngModel)]="acilIstem">Acil İstem</mat-checkbox>
                      <div>
                        <button mat-raised-button type="button" class="btn-teal" (click)="sendIstem()">
                          <mat-icon>send</mat-icon>
                          İstemleri Gönder
                        </button>
                      </div>
                    </div>
                  }

                  <div class="section-label">
                    <mat-icon>biotech</mat-icon>
                    <span>Mevcut Lab Sonuçları</span>
                  </div>
                  <div class="history-list">
                    @for (sonuc of labSonuclari; track sonuc.testAdi) {
                      <div class="history-card">
                        <div class="history-head">
                          <span>{{ sonuc.testAdi }}</span>
                          <span>{{ sonuc.tarih | date:'dd.MM.yyyy HH:mm':'':'tr-TR' }}</span>
                        </div>
                        @for (parametre of sonuc.sonuclar | keyvalue; track parametre.key) {
                          <div class="param-row">
                            <span>{{ parametre.key }}</span>
                            <strong>{{ parametre.value }}</strong>
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              </mat-tab>

              <mat-tab label="Geçmiş">
                <div class="tab-body history-list">
                  @for (muayene of muayeneGecmisi; track muayene.id) {
                    <div class="history-card">
                      <div class="history-head">
                        <span>{{ muayene.tarih | date:'dd.MM.yyyy':'':'tr-TR' }}</span>
                        <span>{{ muayene.doktor }}</span>
                      </div>
                      <p><strong>Tanı:</strong> {{ muayene.tani }}</p>
                      <p><strong>Tedavi:</strong> {{ muayene.tedavi }}</p>
                      @if (muayene.notlar) {
                        <p><strong>Notlar:</strong> {{ muayene.notlar }}</p>
                      }
                    </div>
                  }
                </div>
              </mat-tab>
            </mat-tab-group>
          </section>
        } @else {
          <section class="hbys-card empty-state">
            <mat-icon>person_search</mat-icon>
            <h2>Hasta Seçin</h2>
            <p>Detayları görüntülemek için hasta sırasından veya zaman çizelgesinden bir randevu seçin.</p>
          </section>
        }
      </div>
    </div>
  `,
  styleUrl: './doktor-ekrani.component.scss',
})
export class DoktorEkraniComponent implements OnInit {
  private readonly poliklinikService = inject(PoliklinikService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  displayedColumns = ['saat', 'hasta', 'tip', 'durum', 'islem'];
  randevular: Randevu[] = [];
  filteredRandevular: Randevu[] = [];
  selectedRandevu: Randevu | null = null;
  selectedHasta: Hasta | null = null;
  selectedDurum = '';
  searchQuery = '';
  selectedTabIndex = 0;
  maskPii = true;

  muayeneData = {
    sikayet: '',
    fizikMuayene: '',
    tani: [] as string[],
    tedavi: '',
    kontrolTarihi: undefined as Date | undefined,
    notlar: '',
  };

  istemKategorileri = [
    { name: 'Biyokimya', testler: ['Açlık Kan Şekeri', 'HbA1c', 'Kreatinin', 'ALT', 'AST', 'Lipid Profili'] },
    { name: 'Hematoloji', testler: ['Tam Kan Sayımı', 'Sedimentasyon', 'CRP', 'Ferritin', 'Vitamin B12'] },
    { name: 'Radyoloji', testler: ['Akciğer Grafisi', 'Karın USG', 'Tomografi', 'MRI', 'EKG'] },
  ];

  selectedTests: string[] = [];
  istemNotu = '';
  acilIstem = false;
  muayeneGecmisi: any[] = [];
  labSonuclari: any[] = [];

  ngOnInit(): void {
    this.loadRandevular();
  }

  loadRandevular(): void {
    this.poliklinikService.getBugununRandevulari().subscribe((randevular) => {
      this.randevular = randevular;
      this.filterRandevular();
      this.cdr.markForCheck();
    });
  }

  countByStatus(durum: string): number {
    return this.randevular.filter((r) => r.durum === durum).length;
  }

  displayTc(tc?: string): string {
    if (!tc) return '-';
    if (!this.maskPii || tc.length < 7) return tc;
    return `${tc.slice(0, 3)}*****${tc.slice(-3)}`;
  }

  displayPhone(tel?: string): string {
    if (!tel) return '-';
    if (!this.maskPii || tel.length < 6) return tel;
    return `${tel.slice(0, 4)} *** ** ${tel.slice(-2)}`;
  }

  filterRandevular(): void {
    const query = this.searchQuery.trim().toLowerCase();
    this.filteredRandevular = this.randevular.filter((r) => {
      const matchesDurum = !this.selectedDurum || r.durum === this.selectedDurum;
      const fullName = `${r.hasta.ad} ${r.hasta.soyad}`.toLowerCase();
      const matchesQuery = !query || fullName.includes(query) || r.hasta.tcKimlik.includes(query);
      return matchesDurum && matchesQuery;
    });
  }

  selectRandevu(randevu: Randevu): void {
    this.selectedRandevu = randevu;
    this.loadHastaDetay(randevu.hastaId);

    if (randevu.durum === 'Bekliyor') {
      this.poliklinikService.updateRandevuDurum(randevu.id, 'Başladı').subscribe();
      randevu.durum = 'Başladı';
    }
  }

  loadHastaDetay(hastaId: string): void {
    this.poliklinikService.getHastaDetay(hastaId).subscribe((hasta) => {
      this.selectedHasta = hasta;
      if (hasta) {
        this.poliklinikService.selectPatient(hasta);
        this.loadMuayeneGecmisi(hastaId);
        this.loadLabSonuclari(hastaId);
      }
    });
  }

  loadMuayeneGecmisi(hastaId: string): void {
    this.poliklinikService.getMuayeneTarihi(hastaId).subscribe((gecmis) => {
      this.muayeneGecmisi = gecmis;
    });
  }

  loadLabSonuclari(hastaId: string): void {
    this.poliklinikService.getLabSonuclari(hastaId).subscribe((sonuclar) => {
      this.labSonuclari = sonuclar;
    });
  }

  getYas(dogumTarihi: Date): number {
    const today = new Date();
    const birthDate = new Date(dogumTarihi);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  getDurumBadgeClass(durum: string): string {
    switch (durum) {
      case 'Bekliyor': return 'hbys-badge--warn';
      case 'Başladı': return 'hbys-badge--teal';
      case 'Tamamlandı': return 'hbys-badge--success';
      default: return 'hbys-badge--neutral';
    }
  }

  toggleTest(test: string, checked: boolean): void {
    if (checked && !this.selectedTests.includes(test)) {
      this.selectedTests.push(test);
    } else if (!checked) {
      this.removeTest(test);
    }
  }

  removeTest(test: string): void {
    const index = this.selectedTests.indexOf(test);
    if (index > -1) {
      this.selectedTests.splice(index, 1);
    }
  }

  sendIstem(): void {
    if (this.selectedTests.length === 0 || !this.selectedHasta) return;

    const hastaId = this.selectedHasta.id;
    const hastaAdi = `${this.selectedHasta.ad} ${this.selectedHasta.soyad}`;
    const hastaTcKimlik = this.selectedHasta.tcKimlik;
    const testsToSend = [...this.selectedTests];

    let succeeded = 0;
    const failedTests: string[] = [];

    forkJoin(
      testsToSend.map((test) =>
        this.poliklinikService
          .createIstem({
            hastaId,
            hastaAdi,
            hastaTcKimlik,
            tip: this.getTestTip(test) as 'Laboratuvar' | 'Radyoloji',
            kategori: this.getTestKategori(test),
            testAdi: test,
            acilDurum: this.acilIstem,
            doktorNotu: this.istemNotu,
          })
          .pipe(
            map(() => ({ test, ok: true })),
            catchError(() => of({ test, ok: false }))
          )
      )
    ).subscribe((results) => {
      const okCount = results.filter((r) => r.ok).length;
      const failed = results.filter((r) => !r.ok).map((r) => r.test);

      if (failed.length === 0) {
        this.selectedTests = [];
        this.istemNotu = '';
        this.acilIstem = false;
        this.snackBar.open(`${okCount} tetkik istemi başarıyla gönderildi.`, 'Tamam', { duration: 3000 });
      } else {
        this.selectedTests = failed;
        this.snackBar.open(
          `${okCount} istem gönderildi, ${failed.length} istem başarısız oldu: ${failed.join(', ')}`,
          'Tamam',
          { duration: 5000 }
        );
      }
    });
  }

  getTestTip(test: string): string {
    const radyolojiTestleri = ['Akciğer Grafisi', 'Karın USG', 'Tomografi', 'MRI', 'EKG'];
    return radyolojiTestleri.includes(test) ? 'Radyoloji' : 'Laboratuvar';
  }

  getTestKategori(test: string): string {
    for (const kategori of this.istemKategorileri) {
      if (kategori.testler.includes(test)) return kategori.name;
    }
    return 'Diğer';
  }

  saveMuayene(): void {
    if (!this.selectedHasta || !this.selectedRandevu) return;

    this.poliklinikService.saveMuayene({
      randevuId: this.selectedRandevu.id,
      hastaId: this.selectedHasta.id,
      ...this.muayeneData,
    }).subscribe(() => {
      if (this.selectedRandevu) {
        this.poliklinikService.updateRandevuDurum(this.selectedRandevu.id, 'Tamamlandı').subscribe();
        this.selectedRandevu.durum = 'Tamamlandı';
      }
      this.snackBar.open('Muayene başarıyla kaydedildi.', 'Tamam', { duration: 3000 });
      this.muayeneData = {
        sikayet: '',
        fizikMuayene: '',
        tani: [],
        tedavi: '',
        kontrolTarihi: undefined,
        notlar: '',
      };
    });
  }
}
