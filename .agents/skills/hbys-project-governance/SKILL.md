---
name: hbys-project-governance
description: >-
  HBYS project governance, Git workflow, phased roadmap execution, and approval
  gates. Use at the start and end of every phase in Hastane-Bilgi-Otomasyon.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS Project Governance

Governs branch safety, incremental delivery, and user approval gates.

## Non-Negotiable Rules
1. **Branch Discipline:** Never develop on `main`. Work on `feature/rbac-ui-redesign` (or an approved feature branch).
2. **Remote Safety:** Never `git push` without explicit user approval.
3. **Incremental Refactoring:** Do not rewrite the app from scratch; preserve existing Angular 20 + Angular Material capabilities.
4. **Phase Gate:** Follow `docs/ROADMAP.md` (`Phase 00` through `Phase 05`, including `Phase 03` Admin Paneli and `Phase 04.1` Service & Model Consolidation). At the end of every phase, report:
   - Modified/created files
   - Exact `npm run build` and `ng test` results
   - Browser verification status
   - Recommendations for the next phase
   Then **stop and wait for user approval** before starting the next phase.
5. **Documentation Sync:** Keep `docs/BASELINE.md` and `docs/ROADMAP.md` aligned with major architectural decisions.
