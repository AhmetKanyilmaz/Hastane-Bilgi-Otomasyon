---
name: hbys-data-architecture
description: >-
  HBYS service and domain model consolidation rules for Angular 20 zoneless
  state management. Use when refactoring duplicate services, overlapping models,
  or inline component mock data.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS Data & Service Architecture

Guides Phase 04.1 consolidation of services, models, and state without breaking existing components.

## Known Technical Debt (from `docs/BASELINE.md`)
1. **Duplicate `PoliklinikService`:**
   - `src/app/features/poliklinik/poliklinik.service.ts` (used by `doktor-ekrani.component.ts`)
   - `src/app/services/poliklinik.service.ts` (used by `doktor-randevu.component.ts`)
   - Plus `src/app/features/poliklinik/randevu.service.ts` (used by `randevu-takip.component.ts`).
2. **Overlapping Models:** `muayene.model.ts`, `poliklinik.model.ts`, and `randevu.model.ts` define overlapping `Randevu`, `Muayene`, `Poliklinik`, and `RandevuSlot` interfaces.
3. **Inline Mock Components:** `dashboard`, `insan-kaynaklari`, `poliklinik`, `raporlama`, and `stok-yonetimi` currently hold inline mock arrays instead of injecting services.

## Consolidation Standards
- Unify duplicate services into `src/app/services/` (or feature-scoped facades) with `providedIn: 'root'` and `inject()` DI.
- Use Angular Signals (`signal`, `computed`) or `BehaviorSubject` consistently for zoneless change detection (`provideZonelessChangeDetection()`).
- Keep all service methods SSR-safe (guard `localStorage`/`window`/`document` with `isPlatformBrowser(inject(PLATFORM_ID))`).
