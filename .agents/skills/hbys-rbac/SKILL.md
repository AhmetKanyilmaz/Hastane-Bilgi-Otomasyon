---
name: hbys-rbac
description: >-
  HBYS role-based access control (RBAC) architecture, route guards, sidebar
  filtering, and SSR-safe AuthService rules. Use when adding or modifying routes,
  navigation items, user roles, or authentication flows.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS RBAC & Authentication

Enforces the single-source-of-truth RBAC model established in Phases 01–02.

## Canonical Sources
- **Role Matrix & Defaults:** `src/app/core/auth/rbac.config.ts` (`UserRole`, `ROLE_LABELS`, `ROLE_DEFAULT_ROUTES`, `ROUTE_ROLES`).
- **Route Guards:** `src/app/core/auth/auth.guards.ts` (`authGuard`, `guestGuard`, `roleGuard` — all SSR-safe via `isPlatformBrowser`).
- **Auth State:** `src/app/services/auth.service.ts` (`currentUser` signal + `currentUser$` observable + `localStorage` validation).
- **Navigation:** `src/app/components/layout/sidebar.component.ts` (`SIDEBAR_SECTIONS`) and `src/app/app.routes.ts`.

## Rules
1. **Single Source of Truth:** Every protected route in `app.routes.ts` must live under the `LayoutComponent` parent (`canActivate: [authGuard]`) with `canActivate: [roleGuard]` and `data: { roles: ROUTE_ROLES.<key> }`.
2. **1-to-1 Navigation Parity:** Any route added to `SIDEBAR_SECTIONS` must reference `ROUTE_ROLES.<key>` and exist in `app.routes.ts`. Never hardcode user names, roles, or unguarded routes.
3. **Demo Roles:** `admin`, `doktor`, `laborant`, `mali_personel`, `hasta`. Keep `mali_personel` consistent across `rbac.config.ts`, `AuthService`, and UI labels (do not use legacy `'muhasebe'` key).
4. **No Real Patient/Staff Credentials:** Use only mock demo accounts for development and testing.
