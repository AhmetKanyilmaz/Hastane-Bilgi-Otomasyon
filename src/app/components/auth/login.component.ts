import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { LoginRequest } from '../../models/user.model';
import { AppModeService, AppRuntimeMode } from '../../core/runtime/app-mode.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatSnackBarModule,
    FormsModule,
  ],
  template: `
    <div class="login-container">
      <div class="login-card-container">
        <mat-card class="login-card">
          <mat-card-header>
            <div class="hospital-logo">
              <mat-icon class="hospital-icon">local_hospital</mat-icon>
            </div>
            <mat-card-title class="login-title">Hastane Bilgi Yönetim Sistemi</mat-card-title>
            <mat-card-subtitle>Çalışma modunu seçin ve hesabınızla giriş yapın</mat-card-subtitle>
          </mat-card-header>

          <mat-card-content class="login-content">
            <div class="mode-switcher">
              <mat-button-toggle-group
                [value]="appMode.mode()"
                (change)="onModeChange($event.value)"
                aria-label="Çalışma Modu"
              >
                <mat-button-toggle value="demo">Demo Modu</mat-button-toggle>
                <mat-button-toggle value="server">Server Modu (API)</mat-button-toggle>
              </mat-button-toggle-group>
            </div>

            @if (appMode.isServerMode()) {
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Backend API Adresi</mat-label>
                <input
                  matInput
                  type="url"
                  [ngModel]="apiUrlInput"
                  (ngModelChange)="onApiUrlChange($event)"
                  name="apiBaseUrl"
                  placeholder="http://localhost:3001/api"
                />
                <mat-icon matSuffix>dns</mat-icon>
              </mat-form-field>
            }

            @if (appMode.serverError()) {
              <div class="server-error-box" role="alert">
                <mat-icon>error_outline</mat-icon>
                <span>{{ appMode.serverError() }}</span>
              </div>
            }

            <form (ngSubmit)="onLogin()" #loginForm="ngForm">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Email</mat-label>
                <input
                  matInput
                  type="email"
                  [(ngModel)]="credentials.email"
                  name="email"
                  placeholder="kullanici@hastane.com"
                  required
                />
                <mat-icon matSuffix>email</mat-icon>
              </mat-form-field>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Şifre</mat-label>
                <input
                  matInput
                  [type]="hidePassword ? 'password' : 'text'"
                  [(ngModel)]="credentials.password"
                  name="password"
                  required
                />
                <mat-icon
                  matSuffix
                  (click)="togglePasswordVisibility()"
                  style="cursor: pointer;"
                >
                  {{ hidePassword ? 'visibility_off' : 'visibility' }}
                </mat-icon>
              </mat-form-field>

              @if (appMode.isDemoMode()) {
                <div class="demo-accounts">
                  <h4>Sentetik Demo Hesapları (Şifre: 123456):</h4>
                  <div class="demo-account" (click)="setDemoCredentials('dr.ahmet@hastane.com', '123456')">
                    <mat-icon>medical_services</mat-icon>
                    <span><strong>Doktor:</strong> dr.ahmet@hastane.com</span>
                  </div>
                  <div class="demo-account" (click)="setDemoCredentials('ayse.kaya@hastane.com', '123456')">
                    <mat-icon>science</mat-icon>
                    <span><strong>Laborant:</strong> ayse.kaya@hastane.com</span>
                  </div>
                  <div class="demo-account" (click)="setDemoCredentials('mehmet.demir@hastane.com', '123456')">
                    <mat-icon>account_balance</mat-icon>
                    <span><strong>Mali Personel:</strong> mehmet.demir@hastane.com</span>
                  </div>
                  <div class="demo-account" (click)="setDemoCredentials('admin@hastane.com', '123456')">
                    <mat-icon>admin_panel_settings</mat-icon>
                    <span><strong>Admin:</strong> admin@hastane.com</span>
                  </div>
                </div>
              }

              <button
                mat-raised-button
                color="primary"
                type="submit"
                [disabled]="isSubmitting()"
                class="login-button full-width"
              >
                <mat-icon>login</mat-icon>
                {{ isSubmitting() ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap' }}
              </button>
            </form>
          </mat-card-content>

          <mat-card-footer class="login-footer">
            @if (appMode.isDemoMode()) {
              <p class="demo-note">
                <mat-icon>warning_amber</mat-icon>
                Demo Modu yalnızca tarayıcı içi sentetik veri kullanır; gerçek kimlik doğrulama ve sunucu güvenliği sunmaz. Gerçek kişisel veya sağlık verisi girmeyiniz.
              </p>
            } @else {
              <p class="demo-note">
                <mat-icon>verified_user</mat-icon>
                Server Modu: HttpOnly oturum çerezi, CSRF koruması ve SQLite kalıcılığı ile yerel backend API'ye bağlanır.
              </p>
            }
          </mat-card-footer>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--hbys-navy-950) 0%, var(--hbys-navy-900) 55%, var(--hbys-navy-800) 100%);
      padding: 20px;
      box-sizing: border-box;
    }

    .login-card-container {
      width: 100%;
      max-width: 440px;
    }

    .login-card {
      padding: 24px;
      box-shadow: 0 20px 40px rgba(9, 23, 45, 0.45);
      border-radius: 14px;
      border-top: 4px solid var(--hbys-teal-500);
    }

    .hospital-logo {
      display: flex;
      justify-content: center;
      margin-bottom: 12px;
    }

    .hospital-icon {
      font-size: 42px;
      width: 42px;
      height: 42px;
      color: var(--hbys-teal-600);
    }

    .login-title {
      text-align: center;
      color: var(--hbys-navy-900);
      font-size: 21px;
      font-weight: 700;
      margin-bottom: 4px;
    }

    mat-card-subtitle {
      text-align: center;
      color: var(--hbys-text-subtle);
      font-size: 13px;
    }

    .login-content {
      padding: 16px 0 12px;
    }

    .mode-switcher {
      display: flex;
      justify-content: center;
      margin-bottom: 14px;
    }

    .server-error-box {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 12.5px;
      margin-bottom: 12px;
    }

    .full-width {
      width: 100%;
    }

    .demo-accounts {
      margin: 10px 0 16px;
      padding: 12px;
      background: var(--hbys-surface-muted);
      border: 1px solid var(--hbys-border);
      border-radius: 10px;
    }

    .demo-accounts h4 {
      margin: 0 0 8px 0;
      color: var(--hbys-navy-900);
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .demo-account {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 8px;
      margin: 3px 0;
      cursor: pointer;
      border-radius: 6px;
      transition: background-color 0.18s;
      font-size: 12.5px;
      color: var(--hbys-text);
    }

    .demo-account:hover {
      background-color: var(--hbys-teal-50);
    }

    .demo-account mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: var(--hbys-teal-600);
    }

    .login-button {
      height: 44px;
      font-size: 14.5px;
      font-weight: 600;
      margin-top: 8px;
      background-color: var(--hbys-teal-600) !important;
      color: #ffffff !important;
    }

    .login-button:hover {
      background-color: var(--hbys-teal-700) !important;
    }

    .login-footer {
      text-align: center;
      padding: 10px 0 0;
    }

    .demo-note {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      gap: 6px;
      color: var(--hbys-text-subtle);
      font-size: 11.5px;
      line-height: 1.4;
      margin: 0;
      text-align: left;
    }

    .demo-note mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      flex-shrink: 0;
      color: var(--hbys-teal-600);
    }
  `],
})
export class LoginComponent {
  public readonly appMode = inject(AppModeService);
  credentials: LoginRequest = {
    email: '',
    password: '',
  };
  apiUrlInput = this.appMode.apiBaseUrl();
  hidePassword = true;
  isSubmitting = signal(false);

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {}

  onModeChange(mode: AppRuntimeMode): void {
    this.appMode.setMode(mode);
    this.authService.hydrateFromCurrentMode();
  }

  onApiUrlChange(url: string): void {
    this.apiUrlInput = url;
    this.appMode.setApiBaseUrl(url);
  }

  togglePasswordVisibility(): void {
    this.hidePassword = !this.hidePassword;
  }

  setDemoCredentials(email: string, password: string): void {
    this.credentials.email = email;
    this.credentials.password = password;
  }

  onLogin(): void {
    if (this.isSubmitting()) return;
    if (!this.credentials.email || !this.credentials.password) {
      this.snackBar.open('Lütfen email ve şifre girin', 'Tamam', {
        duration: 3000,
        panelClass: ['error-snackbar'],
      });
      return;
    }

    this.isSubmitting.set(true);
    this.authService.login(this.credentials).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        this.snackBar.open(`Hoş geldiniz, ${response.user.name}!`, 'Tamam', {
          duration: 3000,
          panelClass: ['success-snackbar'],
        });

        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (
          returnUrl &&
          returnUrl.startsWith('/') &&
          !returnUrl.startsWith('/login') &&
          !returnUrl.startsWith('/unauthorized')
        ) {
          this.router.navigateByUrl(returnUrl);
          return;
        }

        this.router.navigate([this.authService.getDefaultRouteForRole(response.user.role)]);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.snackBar.open(error?.message || 'Giriş başarısız. Email ve şifrenizi kontrol edin.', 'Tamam', {
          duration: 4000,
          panelClass: ['error-snackbar'],
        });
      },
    });
  }
}
