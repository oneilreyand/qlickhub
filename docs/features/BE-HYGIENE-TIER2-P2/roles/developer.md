# BE-HYGIENE-TIER2-P2 — Developer Path

**Applicable Policy IDs:** DOC-005, AI-020, SDLC-001

## Inputs and preconditions

- PR 1 (`BE-DRY-CLEANUP-2`, PR #230) telah dipisahkan pada slice Tier 1 tanpa perubahan pada file target PR 2.
- Referensi peran admin kanonis berada di `apps/api/src/policies/shared.ts` (`ADMIN_ROLES` dan helper `isAdmin`).
- Konversi tanggal standar berada di `apps/api/src/utils/dateUtils.ts` (`iso()`).

## Actions and implementation evidence

- Mengekspor `ADMIN_ROLES` di `apps/api/src/policies/shared.ts` dan menggantikan seluruh 34 literal `['owner', 'admin']` di policy, route guard, dan service backend.
- Menghapus alias legacy `formatProblemDetails` di `apps/api/src/http/problemDetails.ts` serta test alias-nya di `apps/api/src/http/__tests__/problemDetails.test.ts`.
- Menghapus cast `any` dan `as unknown as` pada file target (`notificationRoutes`, `taskAcceptanceCheckService`, `leaderService`, `sessionManager`, `memberAccess`, `workspaceMembership`, `mcpAuthServer`, `app.ts`) serta menyelaraskan konversi `iso()`.

## Outputs and handoff

- Branch `refactor/be-hygiene-tier2-p2` dengan bukti `npm run validate`, `npm run quality:check`, `npm run sdlc:check`, `npm --prefix apps/api run build`, dan `test:integration` PostgreSQL diserahkan ke Owner & QA pada PR Tier 2.
