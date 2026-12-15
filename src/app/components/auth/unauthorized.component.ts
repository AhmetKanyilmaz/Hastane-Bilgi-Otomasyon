import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="unauthorized-container">
      <mat-card class="unauthorized-card">
        <div class="icon-wrap">
          <mat-icon color="warn">gpp_maybe</mat-icon>
        </div>
        <h1>403 — Yetkisiz Erişim</h1>
        <p class="description">
          Bu sayfaya erişim yetkiniz bulunmamaktadır.
        </p>
        @if (authService.currentUser(); as user) {
          <p class="role-info">
            Aktif Rol: <strong>{{ authService.getRoleDisplayName(user.role) }}</strong>
          </p>
        }
        <div class="actions">
          <button mat-raised-button color="primary" (click)="goHome()">
            <mat-icon>home</mat-icon>
            Ana Sayfaya Dön
          </button>
          <button mat-stroked-button color="warn" (click)="logout()">
            <mat-icon>logout</mat-icon>
            Farklı Hesapla Giriş Yap
          </button>
        </div>
      </mat-card>
    </div>
  `,
  styles: [`
    .unauthorized-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background-color: #f5f7fa;
    }

    .unauthorized-card {
      max-width: 460px;
      width: 100%;
      padding: 32px;
      text-align: center;
      border-radius: 16px;
    }

    .icon-wrap mat-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      margin-bottom: 12px;
    }

    h1 {
      margin: 0 0 12px;
      font-size: 24px;
      font-weight: 600;
      color: #1e293b;
    }

    .description {
      color: #475569;
      margin: 0 0 8px;
    }

    .role-info {
      color: #334155;
      margin: 0 0 24px;
      font-size: 14px;
    }

    .actions {
      display: flex;
      gap: 12px;
      justify-content: center;
      flex-wrap: wrap;
    }
  `]
})
export class UnauthorizedComponent {
  constructor(
    public authService: AuthService,
    private router: Router
  ) {}

  goHome(): void {
    this.router.navigate([this.authService.getDefaultRouteForRole()]);
  }

  logout(): void {
    this.authService.logout();
  }
}
