import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { User } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
  ],
  template: `
    <mat-toolbar class="navbar">
      <button
        mat-icon-button
        type="button"
        aria-label="Menüyü aç/kapat"
        (click)="menuToggle.emit()"
        class="menu-button"
      >
        <mat-icon>menu</mat-icon>
      </button>

      <div class="topbar-context">
        <span class="system-title">Hastane Bilgi Yönetim Sistemi</span>
        <span class="date-pill">{{ today | date:'dd MMMM yyyy, EEEE':'':'tr-TR' }}</span>
      </div>

      <div class="navbar-spacer"></div>

      @if (currentUser) {
        <div class="navbar-actions">
          <div class="user-chip" [matMenuTriggerFor]="userMenu" role="button" tabindex="0">
            <mat-icon>account_circle</mat-icon>
            <div class="user-chip-text">
              <span class="chip-name">{{ currentUser.name }}</span>
              <span class="chip-role">{{ authService.getRoleDisplayName(currentUser.role) }}</span>
            </div>
            <mat-icon class="dropdown-icon">arrow_drop_down</mat-icon>
          </div>

          <mat-menu #userMenu="matMenu">
            <div class="user-info">
              <div class="user-name">{{ currentUser.name }}</div>
              <div class="user-role">{{ authService.getRoleDisplayName(currentUser.role) }}</div>
              @if (currentUser.department) {
                <div class="user-department">{{ currentUser.department }}</div>
              }
            </div>
            <mat-divider></mat-divider>
            <button mat-menu-item (click)="logout()">
              <mat-icon>logout</mat-icon>
              <span>Çıkış Yap</span>
            </button>
          </mat-menu>
        </div>
      }
    </mat-toolbar>
  `,
  styles: [`
    .navbar {
      position: sticky;
      top: 0;
      z-index: 100;
      height: 50px;
      min-height: 50px;
      padding: 0 16px;
      background-color: var(--hbys-surface);
      color: var(--hbys-navy-900);
      border-bottom: 1px solid var(--hbys-border);
    }

    .menu-button {
      margin-right: 6px;
      color: var(--hbys-navy-900);
    }

    .topbar-context {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .system-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--hbys-navy-900);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .date-pill {
      font-size: 11.5px;
      color: var(--hbys-text-subtle);
      padding: 2px 8px;
      background: var(--hbys-surface-muted);
      border: 1px solid var(--hbys-border);
      border-radius: 999px;
      white-space: nowrap;
    }

    .navbar-spacer {
      flex: 1;
    }

    .navbar-actions {
      display: flex;
      align-items: center;
    }

    .user-chip {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 4px 8px;
      border-radius: 8px;
      border: 1px solid var(--hbys-border);
      background-color: var(--hbys-surface-muted);
      cursor: pointer;
      transition: background-color 0.15s, border-color 0.15s;
    }

    .user-chip:hover {
      background-color: var(--hbys-teal-50);
      border-color: var(--hbys-teal-500);
    }

    .user-chip > mat-icon:first-child {
      font-size: 20px;
      width: 20px;
      height: 20px;
      color: var(--hbys-teal-600);
    }

    .user-chip-text {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
      text-align: left;
    }

    .chip-name {
      font-size: 12px;
      font-weight: 600;
      color: var(--hbys-navy-900);
    }

    .chip-role {
      font-size: 10.5px;
      color: var(--hbys-teal-700);
      font-weight: 500;
    }

    .dropdown-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: var(--hbys-text-subtle);
    }

    .user-info {
      padding: 10px 14px;
      min-width: 190px;
    }

    .user-name {
      font-weight: 600;
      font-size: 13.5px;
      color: var(--hbys-navy-900);
    }

    .user-role {
      color: var(--hbys-teal-700);
      font-size: 12px;
      font-weight: 500;
      margin: 2px 0;
    }

    .user-department {
      color: var(--hbys-text-subtle);
      font-size: 11.5px;
    }

    @media (max-width: 768px) {
      .date-pill {
        display: none;
      }
    }

    @media (max-width: 600px) {
      .system-title {
        font-size: 13px;
      }

      .user-chip-text,
      .dropdown-icon {
        display: none;
      }
    }
  `]
})
export class NavbarComponent {
  @Input() currentUser: User | null = null;
  @Output() menuToggle = new EventEmitter<void>();

  public readonly authService = inject(AuthService);
  public readonly today = new Date();

  logout(): void {
    this.authService.logout();
  }
}
