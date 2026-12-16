# QLICKHUB-PRODUCT-MCP — Build Phase P2 (Grooming Preview & Bounded Read Konteks Folder/Spec)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `9c225be8` (pasca `PR #193` / `P1b`)
**Worktree & Branch:** `.worktrees/wt-mcp-p2-preview` · `feat/mcp-p2-preview`
**WRA:** 6/16 (`Ready` — dalam batas `<= 8/16` G3 Breakdown)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-011`, `FLOW-007`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P2

- **Persetujuan Owner:** `setuju` (2026-12-16) terhadap rencana & Approval Window slice `P2` beserta pembersihan worktree merged `.worktrees/wt-mcp-p1b-read` / branch `feat/mcp-p1b-read`.
- **Ruang lingkup:**
  1. Kontrak kanonis [mcpGrooming.ts](../../../../packages/contracts/src/mcpGrooming.ts) (`McpListFeatureFoldersInputSchema`, `McpGetFeatureSpecInputSchema`, `McpGroomedFeaturePreviewInputSchema`, `McpGroomedFeaturePreviewResultSchema`, `evaluateGroomedFeatureDraft`) + export di `packages/contracts/src/index.ts` dan unit test [mcpGrooming.test.ts](../../../../packages/contracts/src/mcpGrooming.test.ts).
  2. Service read-only Planner [mcpGroomingService.ts](../../../../apps/api/src/modules/mcp/mcpGroomingService.ts) (`requirePlannerMember`, `listPlannerFeatureFolders`, `getPlannerFeatureSpec`, `previewGroomedFeature`) memakai ulang `folderService.getFolderTree`, `featureSpecService.getById`, `evaluateGroomedFeatureDraft`, dan `capacityService.previewAssignmentConflict` (redaksi `AUTH-011` tanpa mutasi DB).
  3. Registrasi 3 tool Planner di [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts) di bawah guard `K4` (`list_feature_folders`, `get_feature_spec`, `preview_groomed_feature`).
  4. Unit test [mcpP2Unit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP2Unit.test.ts), integration test PostgreSQL [mcpP2GroomingPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP2GroomingPostgresIntegration.test.ts), serta pembaruan assertion `tools/list` pada [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB (`0` migrasi), `publish_feature` (`P3`), helper assign kandidat (`P6`), env Production, penambahan label `owner-approved`, atau perubahan pada `codex/prd-mermaid-studio` / `.worktrees/wt-mcp-spike-harden`.

## Deviasi atau Catatan Implementasi

- Karena `folderService.getFolderTree` tidak memeriksa membership sendiri (ditangani di route HTTP), `listPlannerFeatureFolders` menegakkan `requirePlannerMember` (`requireActiveMember` + `isPlanner`) sebelum query folder.
- Karena `featureSpecService.getById` di REST mengizinkan semua active member, `getPlannerFeatureSpec` juga menegakkan `requirePlannerMember` pada v1 sesuai batas `contracts.md` / `authorization.md` hingga v2 baca non-Planner dibangun di `P7`.

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** `evaluateGroomedFeatureDraft` di `@qlick/contracts` memakai ulang `evaluateFeatureSpecSection`, `getTaskScheduleValidationIssue`, dan `DateStringSchema` (tanpa menyalin aturan section/jadwal); `mcpGroomingService.ts` memakai ulang `folderService.getFolderTree`, `featureSpecService.getById`, `capacityService.previewAssignmentConflict`, `requireActiveMember`, dan `isPlanner`.
- **Query / performance:** Verifikasi assignee aktif dikumpulkan dalam satu query batched `WorkspaceMemberModel.findAll` (`Op.in`), serta `previewAssignmentConflict` di-cache per `(assigneeId, startDate, dueDate)` dalam satu pemanggilan preview.
- **Boundary & no-write:** Seluruh 3 tool ditandai `READ_ONLY`, ditolak oleh `K4` (`tools/list` tidak mendaftarkan tool Planner untuk Dev murni -> `-32602`) maupun `requirePlannerMember` per-Workspace (`FORBIDDEN:`), dan `mcpP2GroomingPostgresIntegration` memverifikasi 0 baris tercipta pada `tasks`, `feature_specs`, `task_documents`, `task_requirements`, dan `task_activities`.
- **Dokumentasi & kontrak:** `packages/contracts/src/mcpGrooming.ts`, `contracts.md`, `README.md`, `breakdown.md`, `testing.md`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P2.json`, serta laporan `QLICKHUB_MCP_P2_PREVIEW_2026-12-16.md` diperbarui serentak (`0 baru` di `docs:completeness`).

## Verifikasi Slice P2

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` 1878 modul).
- `npm run validate` — lulus (`docs:check` 12/12, `docsys:test` 25 pass / 0 fail / 4 skip browser unavailable, `docs:completeness` 71 baseline / 0 baru, `eslint` 0 error / 15 warning web pra-ada, `typecheck`, `sdlc:test`, `tier:test`, `theme:check`, `migrations:prod:test`).
- `npm --prefix packages/contracts run test` — `115 passed, 0 failed, 0 skipped` (`29 suites`, termasuk `mcpGrooming.test.ts`).
- `npm --prefix apps/web run test` — `179 passed (179)` file, `1035 passed (1035)` test.
- `npm --prefix apps/api run test:integration` (pada DB disposable bersih bermigrasi kanonikal) — `844 passed, 0 failed, 0 skipped` (`175 suites`, termasuk `dataApiLockdownMigration` & seluruh `30/30` test MCP `P1a`+`P1b`+`P2`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.
- PR **Tier 2** (`packages/contracts/package.json`, `apps/api/src/modules/mcp/**`, `quality/**`; menunggu `CI/verify` + label `owner-approved` dari Owner).
