---
name: hbys-design-system
description: >-
  HBYS Angular Material 20 (Material 3) design system, Turkish locale formatting,
  responsive layout standards, and CSS budget rules. Use when designing, styling,
  or fixing UI layout issues in HBYS components.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS Design System (Angular Material 20 / M3)

Apply this skill when styling or refactoring UI screens in `Hastane-Bilgi-Otomasyon`.

## Core Rules
- **Stack Lock:** Preserve Angular 20 (`provideZonelessChangeDetection()`) and `@angular/material` `^20.1.2` (`mat.theme()` in `src/styles.scss` with `mat.$azure-palette` / `mat.$blue-palette`). Never introduce React, Next.js, or competing UI component libraries.
- **Turkish Locale & Currency:** Always format dates with `tr-TR` (e.g., `15 Aralık 2026, Salı`) and currency with `₺` (`TRY` / `currency:'TRY':'symbol':'1.0-0':'tr-TR'`), never `$` icons paired with `TRY` text.
- **Responsive Shell & Breakpoints:**
  - `LayoutComponent` switches sidenav to `over` below `960px` and `side` at `>= 960px`.
  - Feature screens (especially `/doktor-ekrani`, `/mali-isler`, `/hastalar`) must use CSS Grid / Flexbox wrapping (`minmax()`, `flex-wrap: wrap`) so two-column clinical views stack cleanly at `<= 960px` without clipping or horizontal overflow.
- **Bundle & Style Budgets (`angular.json`):**
  - Keep per-component styles `< 4 kB` (warning) and `< 8 kB` (error). Move shared card, status-badge, KPI-grid, and table styles into `src/styles.scss` or shared partials instead of duplicating large `<style>` / `.css` blocks in components.
  - Keep initial bundle `< 500 kB` by lazy-loading all feature routes and avoiding heavy global imports.
