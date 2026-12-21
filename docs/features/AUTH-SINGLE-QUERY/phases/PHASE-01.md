# AUTH-SINGLE-QUERY — Tahap 4: Build Phase 01 — Single-Query Auth

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1, AC-2, AC-3, AC-4
**Applicable Policy IDs:** AI-009, AI-013, AI-014, PERF-001, AUTH-001, AUTH-005

## Approval Window

- Baseline: `189fd9ba` (`origin/main` setelah PR #263)
- Branch / worktree: `perf/auth-single-query` (`.worktrees/wt-perf-p4-auth-query`)
- Disetujui: Owner, 2026-12-21 ("ok jalankan")

## Log Perubahan

- `apps/api/src/modules/auth/sessionManager.ts`: tambah `isSessionActiveWithUser`.
- `apps/api/src/http/middleware/authenticate.ts`: pakai `isSessionActiveWithUser` & isi `req.authUser`.
- `apps/api/src/modules/auth/auth.routes.ts`: `GET /session` membaca `req.authUser`.
- `apps/api/src/modules/auth/__tests__/authenticateQueryCount.test.ts`: test integrasi PostgreSQL (`captureSql`).
