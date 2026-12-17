# BE-HYGIENE-TIER2 — Release & Readiness

**Status:** Draft
**Applicable Policy IDs:** AI-020, SDLC-001, SDLC-002

## Merge & Tier

- **Tier:** Tier 2 (menyentuh `apps/api/src/policies/**`, `apps/api/src/http/middleware/**`, `apps/api/src/app.ts`, dan `apps/api/src/modules/mcp/**`).
- **Syarat merge:** CI hijau dan label `owner-approved` dipasang langsung oleh Owner (agent tidak boleh memasang atau mencopot label tersebut).
- **Dependensi urutan:** dibuat di atas branch Slice 1 (`refactor/be-dry-cleanup`, PR #224).
- **Rollback:** revert PR squash tanpa dampak skema atau migrasi database.
