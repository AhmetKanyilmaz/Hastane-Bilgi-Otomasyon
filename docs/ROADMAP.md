# HBYS — Transformation Roadmap

This roadmap outlines the phased conversion of `Hastane-Bilgi-Otomasyon` into a role-based, modern, and maintainable Hospital Information Management System (HBYS) while preserving the Angular 20 + Angular Material 20 foundation.

---

## Phase 00 — Repository Audit & Baseline *(Completed)*
- Audit source code, routes, services, models, and unused components.
- Verify `npm ci`, production build (`ng build`), and unit tests (`ng test`).
- Capture baseline UI observations and document findings in `docs/BASELINE.md` and `docs/ROADMAP.md`.
- Create working branch `feature/rbac-ui-redesign` from `main`.

---

## Phase 01 — Authentication, RBAC & Route Guards *(Completed)*
- Activate `LoginComponent` at `/login` with SSR-safe `authGuard`, `guestGuard`, `roleGuard`, and `/unauthorized`.
- Define `ROLE_LABELS`, `ROLE_DEFAULT_ROUTES`, and `ROUTE_ROLES` in `src/app/core/auth/rbac.config.ts`.

---

## Phase 02 — Layout, Sidebar & Navigation Unification *(Completed)*
- Replace hardcoded shell in `app.html` with `LayoutComponent`, `NavbarComponent`, and role-filtered `SidebarComponent`.
- Align sidebar links 1-to-1 with valid routes in `app.routes.ts` and remove dead duplicate dashboard component.

---

## Phase 02.5 — Agent Skills, Navy/Teal Design System & Doktor Paneli *(Completed)*
- Install vetted external skills and project-specific `hbys-*` skills under `.agents/skills/`.
- Establish centralized navy + teal design tokens in `src/styles.scss` (`docs/design/`).
- Redesign `SidebarComponent`, `NavbarComponent`, `LoginComponent`, and `DoktorEkraniComponent` (`/doktor-ekrani`) with masked PII and real `PoliklinikService` bindings.
- Audit 9-role, action-level permission, and multi-role RBAC gaps.

---

## Phase 03 — Admin Paneli & RBAC Genişletme *(Completed)*
- Redesign Admin Dashboard (`/dashboard`) and administrative controls in the navy/teal design system.
- Address RBAC gaps (expand to 9 roles, action-level permissions, and multi-role support if approved).

---

## Phase 04.1 — Service & Model Consolidation *(Completed)*
- Merge duplicate `PoliklinikService` implementations (`services/poliklinik.service.ts` and `features/poliklinik/poliklinik.service.ts`) and align with `RandevuService`.
- Consolidate overlapping domain models (`muayene.model.ts`, `poliklinik.model.ts`, `randevu.model.ts`).
- Extract inline mock data from `dashboard`, `ik`, `poliklinik`, `raporlama`, and `stok` into dedicated Angular services.

---

## Phase 04.2 — Remaining Modules UI/UX & Budget Optimization *(Completed)*
- Apply the navy/teal design system to remaining clinical & administrative modules (`/hastalar`, `/poliklinik`, `/laboratuvar`, `/laborant-ekrani`, `/radyoloji`, `/mali-isler`, `/muhasebe-ekrani`, `/insan-kaynaklari`, `/stok-yonetimi`, `/raporlama`).
- Resolve remaining production bundle (`< 500 kB`) and component style (`< 4 kB`) budget warnings.

---

## Phase 05 — Testing, Accessibility & Production Verification *(Completed)*
- Expand unit and Playwright E2E test coverage across all roles and modules.
- Verify `npm run build`, `ng test --watch=false --browsers=ChromeHeadless`, and full accessibility/responsive checks.
