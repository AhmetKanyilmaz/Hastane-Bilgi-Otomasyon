import { Component, PLATFORM_ID, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { NavbarComponent } from './navbar.component';
import { SidebarComponent } from './sidebar.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatSidenavModule,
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
}
