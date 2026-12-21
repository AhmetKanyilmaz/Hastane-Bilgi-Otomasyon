# HBYS — Repository Audit & Baseline (`4f62051`)

**Repository:** `https://github.com/AhmetKanyilmaz/Hastane-Bilgi-Otomasyon`  
**Branch / Commit:** `main` @ `4f62051` (`README.md`)  
**Audit Date:** 2026-12-15  
**Working Tree Status at Audit:** Clean (`nothing to commit, working tree clean`)

---

## 1. Tech Stack & Dependencies (`package.json`)

| Package | Version |
|---|---|
| `@angular/core`, `@angular/common`, `@angular/router`, `@angular/forms`, `@angular/platform-browser`, `@angular/platform-server`, `@angular/compiler`, `@angular/compiler-cli` | `^20.1.0` |
| `@angular/ssr`, `@angular/build`, `@angular/cli` | `^20.1.1` |
| `@angular/material`, `@angular/cdk` | `^20.1.2` |
| `express` | `^5.1.0` |
| `rxjs` | `~7.8.0` |
| `typescript` | `~5.8.2` |
| `karma` / `jasmine-core` | `~6.4.0` / `~5.8.0` |

**Architecture:** Angular 20 standalone components (`provideZonelessChangeDetection()`, `provideClientHydration(withEventReplay())`), Angular Material 20 (Material 3 `mat.theme()` with `mat.$azure-palette` / `mat.$blue-palette`), Angular SSR (`outputMode: "server"`, `RenderMode.Prerender` for `**`).

---

## 2. Build, Dependency & Test Baseline

### `npm ci`
- **Status:** Passed (exit code `0`, 603 packages installed in 44s).
- **Audit:** 63 vulnerabilities reported (3 low, 19 moderate, 36 high, 5 critical).

### `npm run build` (Production Build)
- **Status:** Passed (exit code `0`, `36.113s`, 15 static routes prerendered).
- **Initial Bundle Size:** `636.38 kB` raw (`156.69 kB` estimated transfer).
- **Budget Warnings (5):**
  1. `bundle initial` exceeded `500.00 kB` budget by `136.38 kB` (`636.38 kB` total).
  2. `src/app/features/radyoloji/radyoloji-ekrani.component.css` exceeded `4.00 kB` by `326 bytes` (`4.33 kB`).
  3. `src/app/features/faturalama/muhasebe-ekrani.component.ts` inline styles exceeded `4.00 kB` by `904 bytes` (`4.90 kB`).
  4. `src/app/features/laboratuvar/laborant-ekrani.component.ts` inline styles exceeded `4.00 kB` by `1.60 kB` (`5.60 kB`).
  5. `src/app/features/stok/stok-yonetimi.component.css` exceeded `4.00 kB` by `999 bytes` (`5.00 kB`).

### `npx ng test --watch=false --browsers=ChromeHeadless`
- **Status:** **FAILED** (`TOTAL: 2 FAILED, 0 SUCCESS`).
- **Scope:** Only 1 spec file exists (`src/app/app.spec.ts`) with 2 tests (`should render title`, `should create the app`).
- **Root Cause:** Both fail with `NG0201: No provider found for ActivatedRoute` because `App` uses `RouterModule` / `RouterLink` in `app.html` and `app.spec.ts` does not provide `provideRouter([])`.

---

## 3. Route Inventory (`src/app/app.routes.ts`)

All 14 feature routes are lazy-loaded standalone components, **completely unprotected** (no `canActivate` / `authGuard` / `roleGuard`), and there is **no `/login` route**:

| Path | Component | In `app.html` Sidenav? | Guarded? |
|---|---|---|---|
| `''` | Redirects to `/dashboard` | — | No |
| `/dashboard` | `features/dashboard/dashboard.component.ts` | Yes | No |
| `/hastalar` | `features/hasta/hasta-islemleri.component.ts` | Yes | No |
| `/poliklinik` | `features/poliklinik/poliklinik.component.ts` | Yes | No |
| `/laboratuvar` | `features/laboratuvar/laboratuvar.component.ts` | Yes | No |
| `/radyoloji` | `features/radyoloji/radyoloji-ekrani.component.ts` | Yes | No |
| `/mali-isler` | `features/mali/mali-isler.component.ts` | Yes | No |
| `/insan-kaynaklari` | `features/ik/insan-kaynaklari.component.ts` | Yes | No |
| `/stok-yonetimi` | `features/stok/stok-yonetimi.component.ts` | Yes | No |
| `/raporlama` | `features/raporlama/raporlama.component.ts` | Yes | No |
| `/randevular` | `features/poliklinik/randevu-takip.component.ts` | **No** | No |
| `/doktor-randevu` | `features/poliklinik/doktor-randevu.component.ts` | **No** | No |
| `/doktor-ekrani` | `features/poliklinik/doktor-ekrani.component.ts` | Yes | No |
| `/laborant-ekrani` | `features/laboratuvar/laborant-ekrani.component.ts` | **No** | No |
| `/muhasebe-ekrani` | `features/faturalama/muhasebe-ekrani.component.ts` | **No** | No |

---

## 4. Auth, Layout, Sidebar & Unused Components Audit

1. **Root Shell (`src/app/app.html`):**
   - Hardcodes the entire layout (`mat-toolbar`, `mat-sidenav-container`, `<router-outlet>`).
   - Hardcodes user identity to **`Admin User` / `Sistem Yöneticisi`** (lines 27–28).
   - Toolbar user menu (`Profil`, `Ayarlar`, `Çıkış`) has **no click handlers**.
2. **Inactive Auth & Layout Components (`src/app/components/`):**
   - `components/auth/login.component.ts` (`LoginComponent`) — **unused** (not routed). Also redirects `mali_personel` to `/faturalama`, which does not exist in `app.routes.ts`.
   - `components/layout/layout.component.ts` (`LayoutComponent`) — **unused** (not routed or imported).
   - `components/layout/navbar.component.ts` (`NavbarComponent`) — only imported by unused `LayoutComponent`. Its `roleMap` uses `'muhasebe'` instead of `'mali_personel'`.
   - `components/layout/sidebar.component.ts` (`SidebarComponent`) — only imported by unused `LayoutComponent`. Has `// @Input() currentUser` commented out and hardcodes `currentUser = { name: 'Admin User', role: 'admin' }`. Its `menuItems` define 26 child routes, **22 of which do not exist** in `app.routes.ts` (e.g., `/hasta-arama`, `/hasta-kayit`, `/doktor-programi`, `/muayene`, `/recete`, `/test-sonuclari`, `/radyoloji-istek`, `/muhasebe`, `/fatura-kesim`, etc.).
   - `components/dashboard/dashboard.component.ts` (`DashboardComponent`) — **unused** (`app.routes.ts` loads `features/dashboard/dashboard.component.ts` instead).
3. **`AuthService` (`src/app/services/auth.service.ts`):**
   - Uses `BehaviorSubject<User | null>` + `localStorage` (guarded with `isPlatformBrowser`).
   - Defines 4 mock users (`doktor`, `laborant`, `mali_personel`, `admin`) with shared password `'123456'`. (`User.role` in `models/user.model.ts` also includes `'hasta'`, which has no mock user).
   - `logout()` navigates to `/login`, which currently does not exist in `app.routes.ts`.

---

## 5. Services, Models & Mock Data Dependencies

### Duplicate Services
- **Two separate `PoliklinikService` classes:**
  - `src/app/features/poliklinik/poliklinik.service.ts` — injected by `doktor-ekrani.component.ts`
  - `src/app/services/poliklinik.service.ts` — injected by `doktor-randevu.component.ts`
- Plus `src/app/features/poliklinik/randevu.service.ts` (`RandevuService`) — injected by `randevu-takip.component.ts`.

### Overlapping Models (`src/app/models/`)
- `muayene.model.ts`, `poliklinik.model.ts`, and `randevu.model.ts` define overlapping interfaces (`Randevu`, `Muayene`, `Poliklinik`, `RandevuSlot`) with differing schemas.
- Other models: `user.model.ts`, `hasta.model.ts`, `laboratuvar.model.ts`, `radyoloji.model.ts`, `fatura.model.ts`.

### Module Mock Data Usage
- **Service-backed (in-memory mock data):**
  - `muhasebe-ekrani.component.ts`, `mali-isler.component.ts` → `FaturalandirmaService`
  - `hasta-islemleri.component.ts` → `HastaService`
  - `laborant-ekrani.component.ts`, `laboratuvar.component.ts` → `LabService`
  - `doktor-ekrani.component.ts` → `features/poliklinik/poliklinik.service.ts`
  - `doktor-randevu.component.ts` → `services/poliklinik.service.ts`
  - `randevu-takip.component.ts` → `RandevuService`
  - `radyoloji-ekrani.component.ts` → `RadyolojiService`
- **Inline mock data (no service imported):**
  - `features/dashboard/dashboard.component.ts`
  - `features/ik/insan-kaynaklari.component.ts`
  - `features/poliklinik/poliklinik.component.ts`
  - `features/raporlama/raporlama.component.ts`
  - `features/stok/stok-yonetimi.component.ts`

---

## 6. Runtime & Visual Baseline (`http://localhost:4200`)

- **Console Errors:** None observed on `/dashboard`, `/hastalar`, `/doktor-ekrani`, `/mali-isler`.
- **Latest Host-Verified Screenshot:** `C:/Users/Ahmet Emirhan/.gemini/antigravity/brain/8b726e1e-9611-42a7-ad58-7a3f5467ed96/browser_evidence/e437025f-4ee3-4d02-8f50-4007bc6e1c3d/final_step_13.png`
- **Key Visual Issues Observed:**
  - Sidebar icons wrap below text labels and trigger a horizontal scrollbar at `862x706`.
  - `/doktor-ekrani` two-column layout breaks severely at `862x706` (right panel compressed to ~70px, left panel pushed down).
  - `/mali-isler` top banner clipped under toolbar, `TRY` prefix paired with `$` icon, tab overflow at `862x706`.
  - `/dashboard` mixes Turkish/English date text (`15 December 2026, Tuesday`) and `$` icon with `TRY` currency.


---

# Phase 1 Baseline Audit (`main` @ `25774d4`)

**Audit Date:** 2026-12-21  
**Branch:** `feature/security-business-logic-improvements` (branched from `main` @ `25774d4`)

## Measured Build, Test & Dependency Baseline

| Metric | Measured Result |
| --- | --- |
| **Karma / Jasmine (`ChromeHeadless`)** | `41 SUCCESS / 0 FAILED` (`6.49s`) |
| **Production Build (`npm run build`)** | Exit `0`, `33.81s` bundle gen (`37.52s` total), `17` prerendered routes, `0` budget warnings |
| **Initial Bundle (Raw / Transfer)** | `368.97 kB` / `102.12 kB` |
| **GitHub Pages Build (`--base-href /Hastane-Bilgi-Otomasyon/`)** | Exit `0`, `30.76s` bundle gen (`35.74s` total), `368.97 kB` / `102.12 kB` |
| **`npm audit` (All Dependencies)** | `60` vulnerabilities (`3` low, `16` moderate, `35` high, `6` critical) |
| **`npm audit --omit=dev` (Production Dependencies)** | `12` vulnerabilities (`1` moderate, `9` high, `2` critical) — `@angular/common`, `@angular/compiler`, `@angular/ssr`, `body-parser`, `path-to-regexp`, `proxy-addr`, `qs` |

## Verified Findings (README Claims vs Source Code)

1. **Persistence & Backend (`src/server.ts`):** Express server only serves Angular SSR and static assets; no data API or database exists. All module records are volatile in-memory arrays.
2. **Authentication & RBAC (`src/app/services/auth.service.ts`, `auth.guards.ts`, `rbac.config.ts`):**
   - Hardcoded password `'123456'`, `'mock-jwt-token'`, and `localStorage` session trusted on reload.
   - Admin CRUD methods (`createUser`, `updateUser`, `toggleUserActive`, `createRole`, `updateRole`) lack service-level `admin:manage` authorization checks.
   - `canAccessRoute()` defaults to `true` for routes missing from `ROUTE_REQUIRED_PERMISSIONS` (default-allow instead of deny-by-default).
   - No record-level isolation (patient self-only, doctor assignment scope, financial staff clinical-note isolation).
3. **Duplicate & Disconnected Data Sources:**
   - Separate patient lists in `HastaService` and `PoliklinikService.mockHastalar` (mismatched names/TC numbers for IDs 1–3).
   - Separate appointment stores in `PoliklinikService.mockRandevular` and `RandevuService.mockRandevular` with incompatible interfaces (`muayene.model.ts` vs `randevu.model.ts`).
   - `StokService` and `InsanKaynaklariService` return fresh static arrays on every read; components mutate local copies.
4. **Appointments (`poliklinik.service.ts:340-382`, `randevu.service.ts:439-454`):**
   - Slot availability uses `Math.random() > 0.3`.
   - `PoliklinikService.randevuAl()` logs to console and returns `of(true)` without creating any record.
   - No double-booking prevention, past-date rejection, or working-hours validation.
5. **Clinical Workflow (`poliklinik.service.ts`, `lab.service.ts`, `radyoloji.service.ts`):**
   - `getMuayeneTarihi(_hastaId)` ignores patient ID and returns hardcoded history.
   - `saveMuayene()` does not persist examinations.
   - Missing `hastaId`/`doktorId` silently fall back to `'1'`.
   - `LabService.onaylaServic()` and `RadyolojiService` mutation methods skip permission checks when `currentUser` is `null`.
   - `RadyolojiService.onaylaRapor()` allows approval without an existing report; no state machine guards transitions.
6. **Billing (`faturalama.service.ts`):**
   - Floating-point currency math instead of integer kuruş.
   - `odemeAl()` accepts negative, zero, NaN, and overpayment amounts, allows paying cancelled invoices, and logs to `console.log`.
   - In-memory `processedActionRefs = new Set<string>()` resets on reload; hardcoded 80% insurance assumption.
7. **Dashboard & Reporting (`dashboard.service.ts:32-57`, `raporlama.service.ts`):**
   - `DashboardService` returns hardcoded numbers (`gunlukHasta: 145`, `gelirToplami: 45780`, etc.), contradicting README's dynamic statistics claim.
   - `RaporlamaService.getSnapshot()` loads all services unconditionally and exposes unauthorized department names in `availableDepartments`.
   - `inDateRange()` treats invalid dates as matching (`return true`), and `escapeCsv()` does not neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`).
8. **Frontend Maintainability:** Large inline-template components (`hasta-islemleri.component.ts` 1315 lines, `randevu-takip.component.ts` 1046 lines, `mali-isler.component.ts` 640 lines, `muhasebe-ekrani.component.ts` 627 lines, `laborant-ekrani.component.ts` 619 lines), synchronous Observable assumptions, and console-only buttons.
