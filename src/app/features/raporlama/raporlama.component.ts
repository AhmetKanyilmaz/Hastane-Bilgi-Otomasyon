import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-raporlama',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule],
  template: `
    <div class="page-container">
      <mat-card class="hbys-card rapor-card">
        <mat-card-header>
          <mat-card-title>
            <mat-icon>assessment</mat-icon>
            Raporlama Modülü
          </mat-card-title>
          <mat-card-subtitle>Klinik ve mali raporlama merkezi</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <p>Raporlama modülü aktif geliştirme kapsamındadır; mevcut rapor özetleri Mali İşler ve Admin Paneli üzerinden görüntülenebilir.</p>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .page-container { padding: 4px 0; }
    .rapor-card { border-left: 4px solid var(--hbys-teal-600); }
    mat-card-title { display: flex; align-items: center; gap: 8px; color: var(--hbys-navy-900); font-size: 17px; font-weight: 700; }
    mat-icon { color: var(--hbys-teal-600); }
  `]
})
export class RaporlamaComponent { }
