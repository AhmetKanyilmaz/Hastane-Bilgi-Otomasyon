import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { User } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { ROUTE_ROLES, UserRole, getEffectiveRoles } from '../../core/auth/rbac.config';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles: UserRole[];
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const SIDEBAR_SECTIONS: NavSection[] = [
  {
    title: 'Ana Menü',
    items: [
      {
        label: 'Dashboard',
        icon: 'dashboard',
        route: '/dashboard',
        roles: ROUTE_ROLES.dashboard,
      },
    ],
  },
  {
    title: 'Klinik Modüller',
    items: [
      {
        label: 'Hasta İşlemleri',
        icon: 'people',
        route: '/hastalar',
        roles: ROUTE_ROLES.hastalar,
      },
      {
        label: 'Poliklinik',
        icon: 'local_hospital',
        route: '/poliklinik',
        roles: ROUTE_ROLES.poliklinik,
      },
      {
        label: 'Doktor Ekranı',
        icon: 'medical_services',
        route: '/doktor-ekrani',
        roles: ROUTE_ROLES.doktorEkrani,
      },
      {
        label: 'Randevu Takip',
        icon: 'event_note',
        route: '/randevular',
        roles: ROUTE_ROLES.randevular,
      },
      {
        label: 'Doktor Randevu',
        icon: 'calendar_month',
        route: '/doktor-randevu',
        roles: ROUTE_ROLES.doktorRandevu,
      },
      {
        label: 'Laboratuvar',
        icon: 'science',
        route: '/laboratuvar',
        roles: ROUTE_ROLES.laboratuvar,
      },
      {
        label: 'Laborant Ekranı',
        icon: 'biotech',
        route: '/laborant-ekrani',
        roles: ROUTE_ROLES.laborantEkrani,
      },
      {
        label: 'Radyoloji',
        icon: 'radiology',
        route: '/radyoloji',
        roles: ROUTE_ROLES.radyoloji,
      },
    ],
  },
  {
    title: 'İdari ve Mali Modüller',
    items: [
      {
        label: 'Mali İşler',
        icon: 'account_balance',
        route: '/mali-isler',
        roles: ROUTE_ROLES.maliIsler,
      },
      {
        label: 'Muhasebe Ekranı',
        icon: 'receipt_long',
        route: '/muhasebe-ekrani',
        roles: ROUTE_ROLES.muhasebeEkrani,
      },
      {
        label: 'İnsan Kaynakları',
        icon: 'groups',
        route: '/insan-kaynaklari',
        roles: ROUTE_ROLES.insanKaynaklari,
      },
      {
        label: 'Stok Yönetimi',
        icon: 'inventory_2',
        route: '/stok-yonetimi',
        roles: ROUTE_ROLES.stokYonetimi,
      },
      {
        label: 'Raporlama',
        icon: 'assessment',
        route: '/raporlama',
        roles: ROUTE_ROLES.raporlama,
      },
    ],
  },
];

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  template: `
    <nav class="sidebar" aria-label="Ana navigasyon">
      <div class="brand-header">
        <div class="brand-badge">
          <mat-icon>local_hospital</mat-icon>
        </div>
        <div class="brand-text">
          <span class="brand-name">HBYS</span>
          <span class="brand-sub">Klinik Portal</span>
        </div>
      </div>

      @if (currentUser) {
        <div class="user-panel">
          <div class="user-icon">
            <mat-icon>account_circle</mat-icon>
          </div>
          <div class="user-info">
            <span class="user-name">{{ currentUser.name }}</span>
            <span class="user-role">{{ authService.getRoleDisplayName(currentUser.role) }}</span>
          </div>
        </div>
      }

      <div class="menu-scroll">
        @for (section of visibleSections; track section.title) {
          <div class="menu-section">
            <div class="menu-header">{{ section.title }}</div>
            <ul class="menu-list">
              @for (item of section.items; track item.route) {
                <li>
                  <a
                    [routerLink]="item.route"
                    routerLinkActive="active"
                    (click)="navigate.emit()"
                  >
                    <mat-icon>{{ item.icon }}</mat-icon>
                    <span class="menu-label">{{ item.label }}</span>
                  </a>
                </li>
              }
            </ul>
          </div>
        }
      </div>
    </nav>
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
    }

    .sidebar {
      height: 100%;
      width: 100%;
      background-color: var(--hbys-navy-900);
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
    }

    .brand-header {
      height: 50px;
      padding: 0 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      background-color: var(--hbys-navy-950);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }

    .brand-badge {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      background-color: var(--hbys-teal-600);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .brand-badge mat-icon {
      font-size: 17px;
      width: 17px;
      height: 17px;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.1;
    }

    .brand-name {
      font-size: 13.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #ffffff;
    }

    .brand-sub {
      font-size: 10px;
      color: #94a3b8;
    }

    .user-panel {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      background-color: rgba(9, 23, 45, 0.45);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      color: #ffffff;
      flex-shrink: 0;
    }

    .user-icon mat-icon {
      font-size: 30px;
      width: 30px;
      height: 30px;
      display: block;
      color: var(--hbys-teal-500);
    }

    .user-info {
      min-width: 0;
    }

    .user-name {
      font-weight: 600;
      font-size: 13.5px;
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-role {
      font-size: 11.5px;
      color: var(--hbys-teal-500);
      font-weight: 500;
      display: block;
    }

    .menu-scroll {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 10px 0 16px;
    }

    .menu-section + .menu-section {
      margin-top: 8px;
    }

    .menu-header {
      padding: 10px 18px 6px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #94a3b8;
      text-transform: uppercase;
    }

    .menu-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .menu-list li a {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 16px;
      margin: 2px 10px;
      border-radius: 8px;
      border-left: 3px solid transparent;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 13.5px;
      font-weight: 500;
      transition: background-color 0.18s, color 0.18s, border-color 0.18s;
      white-space: nowrap;
    }

    .menu-list li a mat-icon {
      font-size: 19px;
      width: 19px;
      height: 19px;
      flex-shrink: 0;
      color: #94a3b8;
    }

    .menu-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .menu-list li a:hover {
      background-color: rgba(255, 255, 255, 0.06);
      color: #ffffff;
    }

    .menu-list li a:hover mat-icon {
      color: var(--hbys-teal-500);
    }

    .menu-list li a.active {
      background-color: var(--hbys-navy-800);
      border-left-color: var(--hbys-teal-500);
      color: #ffffff;
      font-weight: 600;
    }

    .menu-list li a.active mat-icon {
      color: var(--hbys-teal-500);
    }
  `]
})
export class SidebarComponent {
  @Input() currentUser: User | null = null;
  @Output() navigate = new EventEmitter<void>();

  public readonly authService = inject(AuthService);

  get visibleSections(): NavSection[] {
    const roles = getEffectiveRoles(this.currentUser);
    if (roles.length === 0) return [];

    return SIDEBAR_SECTIONS.map((section) => ({
      title: section.title,
      items: section.items.filter((item) => item.roles.some((r) => roles.includes(r))),
    })).filter((section) => section.items.length > 0);
  }
}
