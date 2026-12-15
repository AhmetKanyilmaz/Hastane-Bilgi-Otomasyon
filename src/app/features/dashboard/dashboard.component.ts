import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import {
  DashboardService,
  DashboardIstatistik,
  DashboardAktivite,
  BolumPerformans,
} from '../../services/dashboard.service';
import {
  ROUTE_ROLES,
  ROLE_LABELS,
  ROLE_DEFAULT_ROUTES,
  ROLE_PERMISSIONS,
  UserRole,
} from '../../core/auth/rbac.config';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit {
  public readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);

  tarih = new Date();
  userSearch = '';
  selectedRoleFilter = '';
  userColumns = ['name', 'role', 'department', 'permissions'];

  istatistikler: DashboardIstatistik = {
    gunlukHasta: 0,
    bekleyenRandevu: 0,
    aktifTetkik: 0,
    tamamlananIslem: 0,
    gelirToplami: 0,
  };

  quickLinks = [
    { label: 'Doktor Ekranı', icon: 'medical_services', route: '/doktor-ekrani', roles: ROUTE_ROLES.doktorEkrani },
    { label: 'Hasta İşlemleri', icon: 'people', route: '/hastalar', roles: ROUTE_ROLES.hastalar },
    { label: 'Randevu Takip', icon: 'event', route: '/randevular', roles: ROUTE_ROLES.randevular },
    { label: 'Poliklinik', icon: 'local_hospital', route: '/poliklinik', roles: ROUTE_ROLES.poliklinik },
    { label: 'Laboratuvar', icon: 'science', route: '/laboratuvar', roles: ROUTE_ROLES.laboratuvar },
    { label: 'Radyoloji', icon: 'radiology', route: '/radyoloji', roles: ROUTE_ROLES.radyoloji },
    { label: 'Mali İşler', icon: 'account_balance', route: '/mali-isler', roles: ROUTE_ROLES.maliIsler },
    { label: 'İnsan Kaynakları', icon: 'groups', route: '/insan-kaynaklari', roles: ROUTE_ROLES.insanKaynaklari },
    { label: 'Stok Yönetimi', icon: 'inventory_2', route: '/stok-yonetimi', roles: ROUTE_ROLES.stokYonetimi },
    { label: 'Raporlama', icon: 'assessment', route: '/raporlama', roles: ROUTE_ROLES.raporlama },
  ];

  sonAktiviteler: DashboardAktivite[] = [];
  bolumPerformansi: BolumPerformans[] = [];

  roleMatrix = (Object.keys(ROLE_LABELS) as UserRole[]).map((role) => ({
    role,
    label: ROLE_LABELS[role],
    defaultRoute: ROLE_DEFAULT_ROUTES[role],
    permissionCount: ROLE_PERMISSIONS[role].length,
  }));

  allUsers: User[] = [];
  filteredUsers: User[] = [];

  get isAdmin(): boolean {
    return this.authService.hasPermission('admin:manage');
  }

  get canViewFinancials(): boolean {
    return this.authService.hasPermission('fatura:manage');
  }

  get visibleQuickLinks() {
    return this.quickLinks.filter((link) => this.authService.hasRole(link.roles));
  }

  ngOnInit(): void {
    this.dashboardService.getIstatistikler().subscribe((stats) => (this.istatistikler = stats));
    this.dashboardService.getSonAktiviteler().subscribe((acts) => (this.sonAktiviteler = acts));
    this.dashboardService.getBolumPerformansi().subscribe((perf) => (this.bolumPerformansi = perf));
    this.allUsers = this.authService.getDemoUsers();
    this.filterUsers();
  }

  filterUsers(): void {
    const q = this.userSearch.trim().toLowerCase();
    this.filteredUsers = this.allUsers.filter((u) => {
      const matchesRole = !this.selectedRoleFilter || u.role === this.selectedRoleFilter;
      const matchesText =
        !q ||
        u.name.toLowerCase().includes(q) ||
        (u.department ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q);
      return matchesRole && matchesText;
    });
  }

  getUserPermissionCount(user: User): number {
    return this.authService.getUserPermissions(user).length;
  }
}
