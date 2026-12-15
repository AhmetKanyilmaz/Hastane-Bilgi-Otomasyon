import { Injectable, signal, computed, Inject, PLATFORM_ID } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { User, LoginRequest, AuthResponse } from '../models/user.model';
import { isPlatformBrowser } from '@angular/common';
import {
  UserRole,
  Permission,
  ROLE_LABELS,
  ROLE_DEFAULT_ROUTES,
  ROLE_PERMISSIONS,
  isValidUserRole,
  getEffectiveRoles,
} from '../core/auth/rbac.config';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  public currentUser = signal<User | null>(null);
  public isLoggedIn = computed(() => this.currentUser() !== null);

  private mockUsers: User[] = [
    {
      id: '1',
      name: 'Dr. Ahmet Yılmaz',
      role: 'doktor',
      email: 'dr.ahmet@hastane.com',
      department: 'Dahiliye',
      specialization: 'İç Hastalıkları',
      avatar: 'assets/avatars/doctor1.jpg',
    },
    {
      id: '2',
      name: 'Ayşe Kaya',
      role: 'laborant',
      email: 'ayse.kaya@hastane.com',
      department: 'Laboratuvar',
      avatar: 'assets/avatars/lab1.jpg',
    },
    {
      id: '3',
      name: 'Mehmet Demir',
      role: 'mali_personel',
      email: 'mehmet.demir@hastane.com',
      department: 'Mali İşler',
      avatar: 'assets/avatars/acc1.jpg',
    },
    {
      id: '4',
      name: 'Admin User',
      role: 'admin',
      email: 'admin@hastane.com',
      department: 'Bilgi İşlem',
      avatar: 'assets/avatars/admin1.jpg',
    },
    {
      id: '5',
      name: 'Zeynep Arslan',
      role: 'hemsire',
      email: 'zeynep.arslan@hastane.com',
      department: 'Poliklinik Hemşireliği',
    },
    {
      id: '6',
      name: 'Caner Yıldız',
      role: 'radyoloji_teknisyeni',
      email: 'caner.yildiz@hastane.com',
      department: 'Radyoloji',
    },
    {
      id: '7',
      name: 'Elif Şahin',
      role: 'sekreter',
      email: 'elif.sahin@hastane.com',
      department: 'Hasta Kabul',
    },
    {
      id: '8',
      name: 'Ecz. Murat Aydın',
      role: 'eczaci',
      email: 'murat.aydin@hastane.com',
      department: 'Eczane ve Stok',
    },
    {
      id: '9',
      name: 'Deniz Öztürk',
      role: 'hasta',
      email: 'deniz.ozturk@hastane.com',
      department: 'Hasta Portalı',
    },
  ];

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.loadUserFromStorage();
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    const user = this.mockUsers.find((u) => u.email === credentials.email);

    if (user && credentials.password === '123456') {
      const response: AuthResponse = {
        user,
        token: 'mock-jwt-token',
        expiresIn: 3600,
      };

      this.setCurrentUser(user);
      return of(response);
    }

    return throwError(() => new Error('Invalid credentials'));
  }

  logout(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('currentUser');
    }
    this.currentUser.set(null);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  getDemoUsers(): User[] {
    return [...this.mockUsers];
  }

  isAuthenticated(): boolean {
    return this.currentUserSubject.value !== null;
  }

  getUserRoles(user: User | null = this.getCurrentUser()): UserRole[] {
    return getEffectiveRoles(user);
  }

  hasRole(roleOrRoles: string | string[]): boolean {
    const effectiveRoles = this.getUserRoles();
    if (effectiveRoles.length === 0) return false;

    if (Array.isArray(roleOrRoles)) {
      return roleOrRoles.some((r) => effectiveRoles.includes(r as UserRole));
    }
    return effectiveRoles.includes(roleOrRoles as UserRole);
  }

  getUserPermissions(user: User | null = this.getCurrentUser()): Permission[] {
    const roles = this.getUserRoles(user);
    const perms = roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? []);
    return Array.from(new Set(perms));
  }

  hasPermission(permissionOrPermissions: Permission | Permission[]): boolean {
    const perms = this.getUserPermissions();
    if (perms.length === 0) return false;

    if (Array.isArray(permissionOrPermissions)) {
      return permissionOrPermissions.some((p) => perms.includes(p));
    }
    return perms.includes(permissionOrPermissions);
  }

  getDefaultRouteForRole(role?: UserRole): string {
    const activeRole = role ?? this.getCurrentUser()?.role;
    return activeRole ? (ROLE_DEFAULT_ROUTES[activeRole] ?? '/dashboard') : '/login';
  }

  getRoleDisplayName(role?: string): string {
    if (!role) return '';
    return isValidUserRole(role) ? ROLE_LABELS[role] : role;
  }

  private setCurrentUser(user: User): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('currentUser', JSON.stringify(user));
    }
    this.currentUser.set(user);
    this.currentUserSubject.next(user);
  }

  private loadUserFromStorage(): void {
    if (isPlatformBrowser(this.platformId)) {
      const userJson = localStorage.getItem('currentUser');
      if (userJson) {
        try {
          const user = JSON.parse(userJson);
          if (user && typeof user.id === 'string' && typeof user.name === 'string' && isValidUserRole(user.role)) {
            this.currentUser.set(user);
            this.currentUserSubject.next(user);
          } else {
            localStorage.removeItem('currentUser');
          }
        } catch (error) {
          console.error('Error parsing user from storage:', error);
          localStorage.removeItem('currentUser');
        }
      }
    }
  }
}
