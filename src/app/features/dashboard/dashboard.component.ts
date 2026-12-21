import { Component, OnInit, inject, computed } from '@angular/core';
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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AppModeService } from '../../core/runtime/app-mode.service';
import {
  ALL_PERMISSIONS,
  Permission,
  UserRole,
} from '../../core/auth/rbac.config';
import { User } from '../../models/user.model';
import {
  DashboardService,
  DashboardIstatistik,
  DashboardAktivite,
  BolumPerformans,
} from '../../services/dashboard.service';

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
    MatCheckboxModule,
    MatTabsModule,
    MatSnackBarModule,
    RouterModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit {
  public readonly authService = inject(AuthService);
  private readonly appMode = inject(AppModeService);
  private readonly dashboardService = inject(DashboardService);
  private readonly snackBar = inject(MatSnackBar);

  tarih = new Date();
  allPermissions = ALL_PERMISSIONS;

  // User filter state
  userSearch = '';
  selectedRoleFilter = '';
  selectedStatusFilter: '' | 'aktif' | 'pasif' = '';
  userColumns = ['name', 'role', 'department', 'status', 'actions'];

  // User CRUD form state
  editingUserId: string | null = null;
  userForm = {
    name: '',
    email: '',
    department: '',
    role: 'doktor' as UserRole,
    roles: [] as UserRole[],
    aktif: true,
  };

  // Role CRUD form state
  editingRoleId: string | null = null;
  roleForm = {
    id: '',
    label: '',
    defaultRoute: '/dashboard',
    permissions: [] as Permission[],
  };

  istatistikler: DashboardIstatistik = {
    gunlukHasta: 0,
    bekleyenRandevu: 0,
    aktifTetkik: 0,
    tamamlananIslem: 0,
    gelirToplami: 0,
  };

  quickLinks = [
    { label: 'Doktor Ekranı', icon: 'medical_services', route: '/doktor-ekrani' },
    { label: 'Hasta İşlemleri', icon: 'people', route: '/hastalar' },
    { label: 'Randevu Takip', icon: 'event', route: '/randevular' },
    { label: 'Poliklinik', icon: 'local_hospital', route: '/poliklinik' },
    { label: 'Laboratuvar', icon: 'science', route: '/laboratuvar' },
    { label: 'Radyoloji', icon: 'radiology', route: '/radyoloji' },
    { label: 'Mali İşler', icon: 'account_balance', route: '/mali-isler' },
    { label: 'İnsan Kaynakları', icon: 'groups', route: '/insan-kaynaklari' },
    { label: 'Stok Yönetimi', icon: 'inventory_2', route: '/stok-yonetimi' },
    { label: 'Raporlama', icon: 'assessment', route: '/raporlama' },
  ];

  sonAktiviteler: DashboardAktivite[] = [];
  bolumPerformansi: BolumPerformans[] = [];

  roleDefinitions = computed(() => this.authService.getRoleDefinitions());

  get isAdmin(): boolean {
    return this.authService.hasPermission('admin:manage');
  }

  get canViewFinancials(): boolean {
    return this.authService.hasPermission('fatura:manage');
  }

  get visibleQuickLinks() {
    return this.quickLinks.filter((link) => this.authService.canAccessRoute(link.route));
  }

  get filteredUsers(): User[] {
    const q = this.userSearch.trim().toLowerCase();
    return this.authService.usersSignal().filter((u) => {
      const roles = this.authService.getUserRoles(u);
      const matchesRole = !this.selectedRoleFilter || roles.includes(this.selectedRoleFilter);
      const isAktif = u.aktif !== false;
      const matchesStatus =
        !this.selectedStatusFilter ||
        (this.selectedStatusFilter === 'aktif' && isAktif) ||
        (this.selectedStatusFilter === 'pasif' && !isAktif);
      const matchesText =
        !q ||
        u.name.toLowerCase().includes(q) ||
        (u.department ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesText;
    });
  }

  ngOnInit(): void {
    this.dashboardService.getIstatistikler().subscribe({
      next: (stats) => (this.istatistikler = stats),
      error: (err: Error) => this.snackBar.open(err.message || 'Dashboard verileri yüklenemedi.', 'Tamam', { duration: 4000 }),
    });
    this.dashboardService.getSonAktiviteler().subscribe({
      next: (acts) => (this.sonAktiviteler = acts),
      error: () => {
        // Activity feed error already surfaced if server unreachable
      },
    });
    this.dashboardService.getBolumPerformansi().subscribe({
      next: (perf) => (this.bolumPerformansi = perf),
      error: () => {
        // Department performance error surfaced via primary status banner
      },
    });
    if (this.isAdmin && this.appMode.isServerMode()) {
      this.authService.refreshAdminData();
    }
  }

  // --- User CRUD ---

  editUser(user: User): void {
    this.editingUserId = user.id;
    this.userForm = {
      name: user.name,
      email: user.email || '',
      department: user.department || '',
      role: user.role,
      roles: [...(user.roles ?? [])],
      aktif: user.aktif !== false,
    };
  }

  resetUserForm(): void {
    this.editingUserId = null;
    this.userForm = {
      name: '',
      email: '',
      department: '',
      role: 'doktor',
      roles: [],
      aktif: true,
    };
  }

  saveUser(): void {
    if (this.appMode.isServerMode()) {
      const obs = this.editingUserId
        ? this.authService.updateUserServer(this.editingUserId, this.userForm)
        : this.authService.createUserServer(this.userForm);
      obs.subscribe({
        next: () => {
          this.snackBar.open(
            this.editingUserId ? 'Kullanıcı güncellendi.' : 'Yeni kullanıcı eklendi.',
            'Tamam',
            { duration: 3000 }
          );
          this.resetUserForm();
        },
        error: (err: Error) => {
          this.snackBar.open(err.message || 'Kullanıcı kaydedilemedi.', 'Tamam', { duration: 4000 });
        },
      });
      return;
    }

    const result = this.editingUserId
      ? this.authService.updateUser(this.editingUserId, this.userForm)
      : this.authService.createUser(this.userForm);

    if (!result.ok) {
      this.snackBar.open(result.error || 'İşlem başarısız.', 'Tamam', { duration: 4000 });
      return;
    }

    this.snackBar.open(
      this.editingUserId ? 'Kullanıcı güncellendi.' : 'Yeni kullanıcı eklendi.',
      'Tamam',
      { duration: 3000 }
    );
    this.resetUserForm();
  }

  toggleUserStatus(user: User): void {
    if (this.appMode.isServerMode()) {
      this.authService.updateUserServer(user.id, { aktif: user.aktif === false }).subscribe({
        next: () => {
          this.snackBar.open(`${user.name} hesap durumu güncellendi.`, 'Tamam', { duration: 2500 });
        },
        error: (err: Error) => {
          this.snackBar.open(err.message || 'İşlem engellendi.', 'Tamam', { duration: 4000 });
        },
      });
      return;
    }

    const result = this.authService.toggleUserActive(user.id);
    if (!result.ok) {
      this.snackBar.open(result.error || 'İşlem engellendi.', 'Tamam', { duration: 4000 });
      return;
    }
    this.snackBar.open(`${user.name} hesap durumu güncellendi.`, 'Tamam', { duration: 2500 });
  }

  // --- Role & Permission CRUD ---

  editRole(roleId: string): void {
    const def = this.authService.rolesSignal()[roleId];
    if (!def) return;
    this.editingRoleId = def.id;
    this.roleForm = {
      id: def.id,
      label: def.label,
      defaultRoute: def.defaultRoute,
      permissions: [...def.permissions],
    };
  }

  resetRoleForm(): void {
    this.editingRoleId = null;
    this.roleForm = {
      id: '',
      label: '',
      defaultRoute: '/dashboard',
      permissions: [],
    };
  }

  toggleRolePermission(perm: Permission, checked: boolean): void {
    if (checked && !this.roleForm.permissions.includes(perm)) {
      this.roleForm.permissions = [...this.roleForm.permissions, perm];
    } else if (!checked) {
      this.roleForm.permissions = this.roleForm.permissions.filter((p) => p !== perm);
    }
  }

  saveRole(): void {
    if (this.appMode.isServerMode()) {
      const obs = this.editingRoleId
        ? this.authService.updateRoleServer(this.editingRoleId, {
            label: this.roleForm.label,
            defaultRoute: this.roleForm.defaultRoute,
            permissions: this.roleForm.permissions,
          })
        : this.authService.createRoleServer(this.roleForm);
      obs.subscribe({
        next: () => {
          this.snackBar.open(
            this.editingRoleId ? 'Rol ve izinler güncellendi.' : 'Yeni rol oluşturuldu.',
            'Tamam',
            { duration: 3000 }
          );
          this.resetRoleForm();
        },
        error: (err: Error) => {
          this.snackBar.open(err.message || 'Rol kaydedilemedi.', 'Tamam', { duration: 4000 });
        },
      });
      return;
    }

    const result = this.editingRoleId
      ? this.authService.updateRole(this.editingRoleId, {
          label: this.roleForm.label,
          defaultRoute: this.roleForm.defaultRoute,
          permissions: this.roleForm.permissions,
        })
      : this.authService.createRole(this.roleForm);

    if (!result.ok) {
      this.snackBar.open(result.error || 'Rol kaydedilemedi.', 'Tamam', { duration: 4000 });
      return;
    }

    this.snackBar.open(
      this.editingRoleId ? 'Rol ve izinler güncellendi.' : 'Yeni rol oluşturuldu.',
      'Tamam',
      { duration: 3000 }
    );
    this.resetRoleForm();
  }
}
