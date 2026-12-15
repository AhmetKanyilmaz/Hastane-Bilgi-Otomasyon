---
name: hbys-quality-gate
description: >-
  Verification checklist for HBYS phases: production SSR build, ChromeHeadless
  unit tests, bundle/style budgets, and browser RBAC/UI checks. Use before
  completing any development phase or reporting results.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS Quality Gate

Run and report **actual** tool outputs after the final edit of every phase. Never fabricate or extrapolate results.

## Required Checks
1. **Production & SSR Build:**
   ```powershell
   npm run build
   ```
   - Must exit with code `0` and prerender static routes cleanly.
   - Track initial bundle size (`< 500 kB` target) and component style warnings (`< 4 kB` target).
2. **Unit Tests (Headless Chrome):**
   ```powershell
   npx ng test --watch=false --browsers=ChromeHeadless
   ```
   - Must pass `100%` of specs (`0 FAILED`).
   - All components using `RouterLink` / `ActivatedRoute` must provide `provideRouter([])` in `TestBed`, plus `provideZonelessChangeDetection()`.
3. **Browser Smoke Verification:**
   - Verify unauthenticated redirect to `/login`, role-specific landing routes, `/unauthorized` (403) enforcement, and zero console/network errors on key routes.
   - Use `playwright-cli` or the browser subagent with explicit timeouts; if a browser check cannot complete, report it as `NOT RUN`.
