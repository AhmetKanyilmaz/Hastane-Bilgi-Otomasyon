import { Component, PLATFORM_ID, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { NavbarComponent } from './navbar.component';
import { SidebarComponent } from './sidebar.component';
import { AuthService } from '../../services/auth.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import { DemoRepositoryService } from '../../core/data/demo-repository.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatSidenavModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    NavbarComponent,
    SidebarComponent,
  ],
  template: `
    <mat-sidenav-container class="app-shell">
      <mat-sidenav
        #drawer
        class="sidenav"
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile()"
      >
        <app-sidebar
          [currentUser]="authService.currentUser()"
          (navigate)="isMobile() ? drawer.close() : null"
        />
      </mat-sidenav>

      <mat-sidenav-content class="sidenav-content">
        <app-navbar
          [currentUser]="authService.currentUser()"
          (menuToggle)="drawer.toggle()"
        />
        @if (appMode.isDemoMode()) {
          <div class="mode-banner demo-banner" role="status">
            <mat-icon>info</mat-icon>
            <span>
              <strong>Demo Modu (Sentetik Veri):</strong> Gerçek kimlik doğrulama veya sunucu güvenliği sunmaz. Gerçek kişisel veya sağlık verisi girmeyiniz.
            </span>
            <button mat-stroked-button type="button" class="reset-demo-btn" (click)="resetDemoData()">
              <mat-icon>restart_alt</mat-icon>
              Demo Verilerini Sıfırla
            </button>
          </div>
        } @else if (appMode.serverError()) {
          <div class="mode-banner error-banner" role="alert">
            <mat-icon>cloud_off</mat-icon>
            <span>{{ appMode.serverError() }}</span>
          </div>
        }
        <main class="main-content">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .app-shell {
      height: 100vh;
      width: 100%;
    }

    .sidenav {
      width: 232px;
      border-right: none;
      background-color: var(--hbys-navy-900);
    }

    .sidenav-content {
      display: flex;
      flex-direction: column;
      background-color: var(--hbys-bg);
      min-width: 0;
    }

    .mode-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      font-size: 12px;
      line-height: 1.35;
      flex-wrap: wrap;
    }

    .demo-banner {
      background: #fffbeb;
      color: #78350f;
      border-bottom: 1px solid #fde68a;
    }

    .demo-banner mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #d97706;
    }

    .error-banner {
      background: #fef2f2;
      color: #991b1b;
      border-bottom: 1px solid #fecaca;
    }

    .reset-demo-btn {
      margin-left: auto;
      height: 28px;
      line-height: 26px;
      font-size: 11.5px;
      padding: 0 10px;
    }

    .main-content {
      flex: 1;
      padding: 14px 18px;
      box-sizing: border-box;
    }

    @media (max-width: 768px) {
      .main-content {
        padding: 10px 12px;
      }
    }
  `]
})
export class LayoutComponent {
  public readonly authService = inject(AuthService);
  public readonly appMode = inject(AppModeService);
  private readonly demoRepo = inject(DemoRepositoryService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  public readonly isMobile = signal(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.breakpointObserver
        .observe(['(max-width: 959px)'])
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((state) => {
          this.isMobile.set(state.matches);
        });
    }
  }

  public resetDemoData(): void {
    this.demoRepo.resetAllDemoData();
    this.snackBar.open('Demo verileri başlangıç durumuna sıfırlandı.', 'Tamam', { duration: 3000 });
  }
}
