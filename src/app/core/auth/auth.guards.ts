import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { Permission, UserRole } from './rbac.config';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (!authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree([authService.getDefaultRouteForRole()]);
};

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (!authService.isAuthenticated()) {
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

export const permissionGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (!authService.isAuthenticated()) {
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
