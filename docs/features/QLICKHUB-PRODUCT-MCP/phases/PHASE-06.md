# QLICKHUB-PRODUCT-MCP — Build Phase P6 (Bantuan Assign Planner & Cek Bentrok `K9 = a`)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `b75bd424` (pasca `PR #196` / `P3`)
**Worktree & Branch:** `.worktrees/wt-mcp-p6-assign` · `feat/mcp-p6-assign`
**WRA:** 6/16 (`Ready` — dalam batas `<= 8/16` G3 Breakdown, Opsi A `0` migrasi)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-011`, `FLOW-007`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P6

- **Persetujuan Owner:** `ok jalankan` (2026-12-16) setelah rekomendasi `P6` (Opsi A untuk kedua keputusan) beserta pembersihan worktree merged `.worktrees/wt-mcp-p3-publish` / branch `feat/mcp-p3-publish`.
- **Ruang lingkup:**
  1. Kontrak `P6` & helper kanonis di [mcpGrooming.ts](../../../../packages/contracts/src/mcpGrooming.ts) (`memberSupportsDeliveryArea`, `McpFindAvailableAssigneesInputSchema`, `McpAvailableAssigneeCandidateSchema`, `McpFindAvailableAssigneesResultSchema`, `McpCheckAssignmentConflictInputSchema`, `McpCheckAssignmentConflictResultSchema`) dan unit test [mcpGrooming.test.ts](../../../../packages/contracts/src/mcpGrooming.test.ts).
  2. Service read-only `findAvailableAssignees` & `checkAssignmentConflict` di [mcpGroomingService.ts](../../../../apps/api/src/modules/mcp/mcpGroomingService.ts) dan registrasi 2 tool `READ_ONLY` (`find_available_assignees`, `check_assignment_conflict`) di bawah guard `K4` pada [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts) (tetap passthrough `MCP_OAUTH_ENABLED=false`).
  3. Unit test [mcpP6Unit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP6Unit.test.ts), integration test PostgreSQL [mcpP6AssignPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP6AssignPostgresIntegration.test.ts), serta pembaruan assertion 10 tool Planner di [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), perubahan endpoint `/v1/capacity/*` atau `K9 = a`, aktivasi `MCP_OAUTH_ENABLED=true`, penambahan label `owner-approved`, serta branch `codex/prd-mermaid-studio` / `.worktrees/wt-mcp-spike-harden`.

## Deviasi atau Catatan Implementasi

- **Keputusan 1 (Opsi A):** `findAvailableAssignees` memakai ulang `memberSupportsDeliveryArea` sehingga konsisten dengan `taskLifecycle.ts` & `featureSpecAiService.ts` (`qa` -> `role === 'qa'`, area dev -> `developerSupportsDeliveryArea` atau `dev` legacy tanpa spesialisasi dengan flag `hasUnclassifiedSpecialty: true` dan `specialties: []`).
- **Keputusan 2 (Opsi A) & redaksi `AUTH-011`:** `checkAssignmentConflict` memverifikasi `assigneeId` adalah member aktif non-`support` Workspace target sebelum memanggil `capacityService.previewAssignmentConflict` agar tidak terjadi enumerasi jadwal lintas Workspace; `findAvailableAssignees` juga membuang `id`/`workspaceId`/`title`/`deliveryArea`/`status` pada bentrok lintas Workspace teredaksi sesuai `AssignmentConflictItemSchema`.

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** Memakai ulang `developerSupportsDeliveryArea`, `AssignmentConflictItemSchema`, `AssignmentConflictPreviewResponseSchema`, `capacityService.getTeamCapacityTimeline`, `capacityService.previewAssignmentConflict`, `requirePlannerMember`, dan `WorkspaceMemberModel` default scope non-expired.
- **Privasi & kepatuhan `K9 = a` / `AUTH-011`:** Skema `.strict()` menolak field poin/kapasitas/cuti (`weeklyPoints`, `effectiveWeeklyPoints`, `timeOff`), redaksi lintas Workspace membuang identifier tugas/Workspace asing, dan cek active-member non-`support` mencegah probing user eksternal/kedaluwarsa.
- **Query & batas tool:** Seluruh kandidat & beban dimuat secara batched via `capacityService`; `check_assignment_conflict` identik dengan `POST /v1/workspaces/:workspaceId/capacity/assignment-preview` dan tetap bersifat advisory (`FLOW-007`).
- **Dokumentasi & kontrak:** `contracts.md`, `README.md`, `breakdown.md`, `testing.md`, `TODO.md`, `PHASE-06.md`, laporan `QLICKHUB_MCP_P6_ASSIGN_2026-12-16.md`, dan `quality/manifests/QLICKHUB-PRODUCT-MCP-P6.json` diperbarui serentak (`0 baru` di `docs:completeness`).

## Verifikasi Slice P6

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` 1878 modul).
- `npm run validate` — lulus (`docs:check` 12/12, `docsys:test` 25 pass / 0 fail / 4 skipped browser unavailable, `docs:completeness` 71 baseline / 0 baru, `eslint` 0 error / 15 warning web pra-ada, `typecheck`, `sdlc:test` 10/10, `migrations:prod:test` 5/5, `agent:policy:test` 22/22, `tier:test` 5/5, `theme:check`, `env:examples:test` 5/5, `env:examples:check`).
- `npm --prefix packages/contracts run test` — `117 passed, 0 failed, 0 skipped` (`29 suites`, termasuk unit test kontrak `P6` di `mcpGrooming.test.ts`).
- `npm --prefix apps/web run test` — `180 passed (180)` file, `1040 passed (1040)` test.
- `npm --prefix apps/api run test:integration` (pada DB PostgreSQL disposable bersih bermigrasi kanonikal) — `854 passed, 0 failed, 0 skipped` (`179 suites`, termasuk seluruh `40/40` test MCP `P1a`+`P1b`+`P2`+`P3`+`P6`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.
- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `quality/**`; menunggu `CI/verify` + label `owner-approved` dari Owner).
