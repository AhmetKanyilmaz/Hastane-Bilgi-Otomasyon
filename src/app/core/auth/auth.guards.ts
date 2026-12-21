import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AppModeService } from '../runtime/app-mode.service';
import { Permission, UserRole } from './rbac.config';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const appMode = inject(AppModeService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const check = (authenticated: boolean): boolean | UrlTree =>
    authenticated
      ? true
      : router.createUrlTree(['/login'], {
          queryParams: { returnUrl: state.url },
        });

  if (authService.isAuthenticated() || appMode.isDemoMode()) {
    return check(authService.isAuthenticated());
  }

  return authService.ensureSessionRestored().pipe(map(check));
};

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const appMode = inject(AppModeService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const check = (authenticated: boolean): boolean | UrlTree =>
    !authenticated ? true : router.createUrlTree([authService.getDefaultRouteForRole()]);

  if (authService.isAuthenticated() || appMode.isDemoMode()) {
    return check(authService.isAuthenticated());
  }

  return authService.ensureSessionRestored().pipe(map(check));
};

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const appMode = inject(AppModeService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const check = (authenticated: boolean): boolean | UrlTree => {
    if (!authenticated) {
      return router.createUrlTree(['/login']);
    }

    const routePath = route.routeConfig?.path ? `/${route.routeConfig.path}` : '';
    if (routePath && authService.canAccessRoute(routePath)) {
      return true;
    }

    const allowedRoles = route.data?.['roles'] as UserRole[] | undefined;
    if (!routePath && (!allowedRoles || allowedRoles.length === 0 || authService.hasRole(allowedRoles))) {
      return true;
    }

    return router.createUrlTree(['/unauthorized']);
  };

  if (authService.isAuthenticated() || appMode.isDemoMode()) {
    return check(authService.isAuthenticated());
  }

  return authService.ensureSessionRestored().pipe(map(check));
};

export const permissionGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const appMode = inject(AppModeService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const check = (authenticated: boolean): boolean | UrlTree => {
    if (!authenticated) {
      return router.createUrlTree(['/login']);
    }

    const requiredPermissions = route.data?.['permissions'] as Permission[] | undefined;
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    if (authService.hasPermission(requiredPermissions)) {
      return true;
    }

    return router.createUrlTree(['/unauthorized']);
  };

  if (authService.isAuthenticated() || appMode.isDemoMode()) {
    return check(authService.isAuthenticated());
  }

  return authService.ensureSessionRestored().pipe(map(check));
};
