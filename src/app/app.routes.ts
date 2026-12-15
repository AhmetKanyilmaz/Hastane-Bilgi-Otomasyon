import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { ROUTE_ROLES } from './core/auth/rbac.config';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./components/auth/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'unauthorized',
    canActivate: [authGuard],
    loadComponent: () => import('./components/auth/unauthorized.component').then(m => m.UnauthorizedComponent),
  },
  {
    path: '',
    loadComponent: () => import('./components/layout/layout.component').then(m => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.dashboard },
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'hastalar',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.hastalar },
        loadComponent: () => import('./features/hasta/hasta-islemleri.component').then(m => m.HastaIslemleriComponent),
      },
      {
        path: 'poliklinik',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.poliklinik },
        loadComponent: () => import('./features/poliklinik/poliklinik.component').then(m => m.PoliklinikComponent),
      },
      {
        path: 'laboratuvar',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.laboratuvar },
        loadComponent: () => import('./features/laboratuvar/laboratuvar.component').then(m => m.LaboratuvarComponent),
      },
      {
        path: 'radyoloji',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.radyoloji },
        loadComponent: () => import('./features/radyoloji/radyoloji-ekrani.component').then(m => m.RadyolojiEkraniComponent),
      },
      {
        path: 'mali-isler',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.maliIsler },
        loadComponent: () => import('./features/mali/mali-isler.component').then(m => m.MaliIslerComponent),
      },
      {
        path: 'insan-kaynaklari',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.insanKaynaklari },
        loadComponent: () => import('./features/ik/insan-kaynaklari.component').then(m => m.InsanKaynaklariComponent),
      },
      {
        path: 'stok-yonetimi',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.stokYonetimi },
        loadComponent: () => import('./features/stok/stok-yonetimi.component').then(m => m.StokYonetimiComponent),
      },
      {
        path: 'raporlama',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.raporlama },
        loadComponent: () => import('./features/raporlama/raporlama.component').then(m => m.RaporlamaComponent),
      },
      {
        path: 'randevular',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.randevular },
        loadComponent: () => import('./features/poliklinik/randevu-takip.component').then(m => m.RandevuTakipComponent),
      },
      {
        path: 'doktor-randevu',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.doktorRandevu },
        loadComponent: () => import('./features/poliklinik/doktor-randevu.component').then(m => m.DoktorRandevuComponent),
      },
      {
        path: 'doktor-ekrani',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.doktorEkrani },
        loadComponent: () => import('./features/poliklinik/doktor-ekrani.component').then(m => m.DoktorEkraniComponent),
      },
      {
        path: 'laborant-ekrani',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.laborantEkrani },
        loadComponent: () => import('./features/laboratuvar/laborant-ekrani.component').then(m => m.LaborantEkraniComponent),
      },
      {
        path: 'muhasebe-ekrani',
        canActivate: [roleGuard],
        data: { roles: ROUTE_ROLES.muhasebeEkrani },
        loadComponent: () => import('./features/faturalama/muhasebe-ekrani.component').then(m => m.MuhasebeEkraniComponent),
      },
    ],
  },
  { path: '**', redirectTo: '/dashboard' },
];
