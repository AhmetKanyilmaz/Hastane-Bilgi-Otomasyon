import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { LoginRequest } from '../../models/user.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatSnackBarModule,
    FormsModule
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
            <mat-card-subtitle>Email ve şifrenizle giriş yapın</mat-card-subtitle>
          </mat-card-header>
          
          <mat-card-content class="login-content">
            <form (ngSubmit)="onLogin()" #loginForm="ngForm">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Email</mat-label>
                <input 
                  matInput 
                  type="email" 
                  [(ngModel)]="credentials.email" 
                  name="email"
                  placeholder="kullanici@hastane.com"
                  required>
                <mat-icon matSuffix>email</mat-icon>
              </mat-form-field>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Şifre</mat-label>
                <input 
                  matInput 
                  [type]="hidePassword ? 'password' : 'text'" 
                  [(ngModel)]="credentials.password" 
                  name="password"
                  required>
                <mat-icon 
                  matSuffix 
                  (click)="togglePasswordVisibility()"
                  style="cursor: pointer;">
                  {{hidePassword ? 'visibility_off' : 'visibility'}}
                </mat-icon>
              </mat-form-field>

              <div class="demo-accounts">
                <h4>Demo Hesaplar:</h4>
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

              <button 
                mat-raised-button 
                color="primary" 
                type="submit" 
                class="login-button full-width">
                <mat-icon>login</mat-icon>
                Sisteme Giriş Yap
              </button>
            </form>
          </mat-card-content>

          <mat-card-footer class="login-footer">
            <p class="demo-note">
              <mat-icon>info</mat-icon>
              Bu bir demo sistemidir. Tüm şifreler: 123456
            </p>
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
      max-width: 420px;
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
      padding: 20px 0 12px;
    }

    .full-width {
      width: 100%;
    }

    .demo-accounts {
      margin: 12px 0 16px;
      padding: 12px;
      background: var(--hbys-surface-muted);
      border: 1px solid var(--hbys-border);
      border-radius: 10px;
    }

    .demo-accounts h4 {
      margin: 0 0 8px 0;
      color: var(--hbys-navy-900);
      font-size: 12.5px;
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
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--hbys-text-subtle);
      font-size: 12px;
      margin: 0;
    }

    .demo-note mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
      color: var(--hbys-teal-600);
    }
  `]
})
export class LoginComponent {
  credentials: LoginRequest = {
    email: '',
    password: ''
  };
  hidePassword = true;

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {}

  togglePasswordVisibility(): void {
    this.hidePassword = !this.hidePassword;
  }

  setDemoCredentials(email: string, password: string): void {
    this.credentials.email = email;
    this.credentials.password = password;
  }

  onLogin(): void {
    if (!this.credentials.email || !this.credentials.password) {
      this.snackBar.open('Lütfen email ve şifre girin', 'Tamam', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    this.authService.login(this.credentials).subscribe({
      next: (response) => {
        this.snackBar.open(`Hoş geldiniz, ${response.user.name}!`, 'Tamam', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });

        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/login') && !returnUrl.startsWith('/unauthorized')) {
          this.router.navigateByUrl(returnUrl);
          return;
        }

        this.router.navigate([this.authService.getDefaultRouteForRole(response.user.role)]);
      },
      error: (error) => {
        this.snackBar.open('Giriş başarısız. Email ve şifrenizi kontrol edin.', 'Tamam', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }
}
