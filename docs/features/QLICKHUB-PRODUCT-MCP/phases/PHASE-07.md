# QLICKHUB-PRODUCT-MCP — Build Phase P7 (18 Tool Read-Only v2 Semua Role, Leader, & Filter `tools/list` `K4`)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `ca02ebd6`
**Worktree & Branch:** `.worktrees/wt-mcp-p7-read` · `feat/mcp-p7-read`
**WRA:** 6/16 (`Ready` — Opsi 1 seluruh 18 tool `v2` read-only dalam 1 slice, `0` migrasi DB baru, `0` perubahan UI)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-043`, `ADR-049`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P7

- **Persetujuan Owner:** `ok jalankan` (2026-12-16) terhadap rencana & Approval Window slice `P7` (`QLICKHUB-PRODUCT-MCP-P7`, Opsi 1 seluruh 18 tool read-only `v2` dalam 1 slice dengan `0` migrasi database dan `0` perubahan UI).
- **Ruang lingkup (`18` tool read-only baru; `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`):**
  1. Kontrak Zod & matriks kapabilitas peran di [mcpRead.ts](../../../../packages/contracts/src/mcpRead.ts), ekspor di [index.ts](../../../../packages/contracts/src/index.ts), serta unit test [mcpRead.test.ts](../../../../packages/contracts/src/mcpRead.test.ts) & skrip test di [package.json](../../../../packages/contracts/package.json).
  2. Helper validasi bersama `parseOrBadRequest` di [mcpValidation.ts](../../../../apps/api/src/modules/mcp/mcpValidation.ts) (dipakai ulang oleh [mcpGroomingService.ts](../../../../apps/api/src/modules/mcp/mcpGroomingService.ts) dan [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts)).
  3. Penambahan loader terbatch `listTaskRequirementsWithCriteria` di [requirementService.ts](../../../../apps/api/src/modules/requirements/requirementService.ts) (memakai ulang `formatLink` dan `formatAcceptanceCriterion`).
  4. Service read-only `v2` di [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts) dan registrasi terfilter `K4` di [mcpReadToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts) + [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts):
     - **Shared (`owner`, `admin`, `po`, `dev`, `qa` aktif non-`support`, 9 tool):** `get_my_work_report`, `get_feature`, `list_subtasks`, `get_subtask`, `get_task_activity`, `list_task_relations`, `get_requirements_with_ac`, `list_comments`, `list_blockers`.
     - **Developer (`dev`, 1 tool):** `get_developer_readiness`.
     - **QA (`qa`, 4 tool):** `get_qa_workflow_summary`, `list_test_cases`, `get_test_case`, `list_test_runs`.
     - **Leader (`owner`, `admin` non-arsip, 4 tool):** `get_leader_pipeline`, `get_leader_timeline`, `get_leader_quality`, `get_leader_digest`.
  5. Unit test [mcpP7Unit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP7Unit.test.ts), integration test PostgreSQL [mcpP7ReadPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts), dan pembaruan assertion jumlah tool `owner` (`23`) & `dev` (`13`) di [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), tool write `v3` (`P8a`/`P8b` / `K6`), perubahan frontend/UI, perubahan env Production, atau penambahan label `owner-approved`.

## Deviasi atau Catatan Implementasi

- Karena route REST task-read bergantung pada middleware `requireTaskReadAccess`, `mcpReadService.ts` menerapkan helper `assertTaskReadable` yang memverifikasi keanggotaan aktif non-`support` dan `assertTaskAccessForActor` (`ADR-043`) sebelum memanggil service `taskService`, `taskDiscussionService`, `listTaskBlockers`, `listTaskRelations`, dan `listTaskRequirementsWithCriteria`.
- Karena endpoint REST `leaderService.getLeaderTimeline`, `getLeaderQualityMetrics`, dan `getLeaderReportDigest` mengembalikan payload kosong saat aktor tidak memiliki Workspace `owner`/`admin` (dan `getLeaderQualityMetrics` tidak menyaring `archivedAt: null`), `mcpReadService.ts` menjalankan `requireLeaderScope` terlebih dahulu agar aktor `po`/`dev`/`qa` atau parameter `workspaceIds` di luar kewenangan ditolak fail-closed (`FORBIDDEN:`).

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** Mengekstrak `parseOrBadRequest` ke `mcpValidation.ts`, memakai ulang `deriveMcpRoleCapabilities`, `formatLink`, `formatAcceptanceCriterion`, `assertTaskAccessForActor`, `buildWorkReport`, `getDeveloperTaskReadiness`, `listWorkspaceTestCases`/`getTestCaseDetail`/`listWorkspaceTestRuns`, serta seluruh query Leader/Task/Requirement eksisting tanpa menduplikasi rumus kesiapan atau antrean.
- **Boundary & keamanan:** Tool `K6` (`write`) tetap nol di `tools/list`; `support`-only ditolak pada batas panggilan tool read task; lintas Workspace yang tersembunyi disensor sesuai `AUTH-011`.

## Verifikasi Slice P7

- `npm --prefix packages/contracts run test` — `120 passed, 0 failed, 0 skipped` (`30 suites`, termasuk unit test kontrak `P7` di `mcpRead.test.ts`).
- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` `1879` modul `built in 3.49s`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test` `25 pass / 0 fail / 4 skipped` browser unavailable, `docs:completeness` `70` baseline / `0` baru, `eslint` `0` error / `15` warning web pra-ada, `typecheck`, `sdlc:test` `10/10`, `migrations:prod:test` `5/5`, `agent:policy:test` `22/22`, `tier:test` `5/5`, `theme:check`, `env:examples:test` `5/5`, `env:examples:check`).
- `npm --prefix apps/web run test` — `Test Files 180 passed (180)`, `Tests 1042 passed (1042)`.
- `npm --prefix apps/api run test:integration` (pada PostgreSQL lokal `qa_management_test` dengan skema termigrasi) — `861 passed, 0 failed, 0 skipped` (`181 suites`, termasuk `mcpP7Unit` `2/2`, `mcpP7ReadPostgresIntegration` `5/5`, `mcpP1bToolsPostgresIntegration` `4/4`, serta seluruh suite `P1a`–`P6`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run quality:check` — lulus (`21 changed file(s)`, `Inferred scopes: none`, `Quality evidence coverage is complete`).
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.
- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `packages/contracts/**` & `apps/api/src/modules/requirements/**`; menunggu `CI/verify` + label `owner-approved` dari Owner).
