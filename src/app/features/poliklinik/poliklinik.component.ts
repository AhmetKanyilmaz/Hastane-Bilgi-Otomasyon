import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatGridListModule } from '@angular/material/grid-list';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-poliklinik',
  standalone: true,
  imports: [
    CommonModule, 
    MatCardModule, 
    MatIconModule, 
    MatButtonModule, 
    MatGridListModule,
    RouterModule
  ],
  template: `
    <div class="hbys-page">
      <div class="hbys-module-header">
        <div class="hbys-module-header__title">
          <mat-icon>local_hospital</mat-icon>
          <div>
            <h2>Poliklinik Yönetim Sistemi</h2>
            <p>Hasta randevuları ve poliklinik işlemleri</p>
          </div>
        </div>
      </div>

      <div class="module-grid">
        <mat-card class="hbys-card module-card" routerLink="/randevular">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>event</mat-icon>
              Randevu Takip
            </mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Hasta randevularını görüntüle, yönet ve takip et</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-flat-button class="btn-teal">
              <mat-icon>arrow_forward</mat-icon>
              Randevu Takibe Git
            </button>
          </mat-card-actions>
        </mat-card>

        <mat-card class="hbys-card module-card" routerLink="/doktor-randevu">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>person</mat-icon>
              Doktor Randevu
            </mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Doktor randevu yönetimi ve hasta kabul işlemleri</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-flat-button color="primary">
              <mat-icon>arrow_forward</mat-icon>
              Doktor Randevuya Git
            </button>
          </mat-card-actions>
        </mat-card>

        <mat-card class="hbys-card module-card">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>medical_services</mat-icon>
              Muayene Odaları
            </mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Muayene odası durumları ve hasta akışı</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-stroked-button disabled>
              <mat-icon>build</mat-icon>
              Planlama Aşamasında
            </button>
          </mat-card-actions>
        </mat-card>

        <mat-card class="hbys-card module-card">
          <mat-card-header>
            <mat-card-title>
              <mat-icon>schedule</mat-icon>
              Vardiya Yönetimi
            </mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>Doktor ve hemşire vardiya planlaması</p>
          </mat-card-content>
          <mat-card-actions>
            <button mat-stroked-button disabled>
              <mat-icon>build</mat-icon>
              Planlama Aşamasında
            </button>
          </mat-card-actions>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .module-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 14px;
    }

    .module-card {
      cursor: pointer;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      border-top: 3px solid var(--hbys-teal-600);
    }

    .module-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--hbys-shadow-md) !important;
    }

    .module-card mat-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      font-weight: 700;
      color: var(--hbys-navy-900);
    }

    .module-card mat-card-title mat-icon {
      color: var(--hbys-teal-600);
    }

    .module-card mat-card-content {
      margin: 10px 0 4px;
      color: var(--hbys-text-muted);
      font-size: 13px;
    }

    .module-card mat-card-actions {
      padding: 8px 16px 14px;
    }

    .module-card button {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
  `]
})
export class PoliklinikComponent implements OnInit {
  
  constructor() { }

  ngOnInit(): void {
    console.log('Poliklinik modülü yüklendi');
  }
}
