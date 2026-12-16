# QLICKHUB-PRODUCT-MCP — Build Phase P8a (`11` Tool Write `v3` Shared, Planner Assignment & Developer + Hardening `get_my_work_queue` Arsip)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `23529e38` (pasca `PR #202` / `P7`)
**Worktree & Branch:** `.worktrees/wt-mcp-p8a-write` · `feat/mcp-p8a-write`
**WRA:** 7/16 (`Ready` — Opsi 1 `11` tool write `v3` + hardening `get_my_work_queue` arsip, `0` migrasi DB, `0` perubahan UI)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-038`, `ADR-043`, `ADR-045`, `ADR-048`, `ADR-049`, `ADR-052`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P8a

- **Persetujuan Owner:** `ok jalankan` (2026-12-16) terhadap rencana & Approval Window slice `P8a` (`QLICKHUB-PRODUCT-MCP-P8A`, Opsi 1, `0` migrasi database, `0` perubahan UI), beserta pembersihan worktree merged `.worktrees/wt-mcp-p7-read`.
- **Ruang lingkup (`11` tool write `v3`, seluruhnya `readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: false` + hardening `get_my_work_queue` arsip):**
  1. Kontrak Zod & matriks visibilitas `K4` `MCP_P8A_TOOL_VISIBILITY` di [mcpWrite.ts](../../../../packages/contracts/src/mcpWrite.ts), ekspor di [index.ts](../../../../packages/contracts/src/index.ts), serta unit test [mcpWrite.test.ts](../../../../packages/contracts/src/mcpWrite.test.ts) & skrip di [package.json](../../../../packages/contracts/package.json).
  2. Guard bersama [mcpGuards.ts](../../../../apps/api/src/modules/mcp/mcpGuards.ts) (`assertWorkspaceActive`, `assertTaskReadable`, `buildMcpAuditMetadata`), dipakai ulang oleh [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts), [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts) (`get_my_work_queue` arsip -> `CONFLICT:`), dan [mcpWriteService.ts](../../../../apps/api/src/modules/mcp/mcpWriteService.ts).
  3. Propagasi opsional `options?: { auditMetadata?: Record<string, unknown> }` yang atomik di dalam transaksi SQL service domain existing ([taskAssignment.ts](../../../../apps/api/src/modules/tasks/internal/taskAssignment.ts), [taskLifecycle.ts](../../../../apps/api/src/modules/tasks/internal/taskLifecycle.ts), [taskService.ts](../../../../apps/api/src/modules/tasks/taskService.ts), [taskDiscussionService.ts](../../../../apps/api/src/modules/tasks/taskDiscussionService.ts), [taskBlockers.ts](../../../../apps/api/src/modules/tasks/internal/taskBlockers.ts), [taskAcceptanceCheckService.ts](../../../../apps/api/src/modules/tasks/taskAcceptanceCheckService.ts), [featureReadinessService.ts](../../../../apps/api/src/modules/featureReadiness/featureReadinessService.ts), dan [bugService.ts](../../../../apps/api/src/modules/bugs/bugService.ts)) tanpa mengubah perilaku REST atau memicu ketergantungan balik ke modul `mcp/`.
  4. Registrasi `11` tool write `P8a` terfilter `K4` di [mcpWriteToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts) & [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts):
     - **Shared non-`support` (`owner`, `admin`, `po`, `dev`, `qa`):** `add_comment`, `open_blocker`, `resolve_blocker`, `update_subtask_status`.
     - **Planner (`owner`, `admin`, `po`):** `release_subtask`, `reassign_subtask`.
     - **Dev & QA Subtask Claim / Readiness (`dev`, `qa`):** `claim_subtask`, `submit_readiness_review`.
     - **Developer / Leader AC Check (`owner`, `admin`, `dev`):** `mark_acceptance_check`.
     - **Developer Bug Resolution (`dev`):** `record_bug_resolution`.
     - **QA / Leader Bug Triage Evidence (`owner`, `admin`, `qa`):** `add_bug_evidence_link`.
  5. Unit & PostgreSQL integration tests: [mcpP8aUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP8aUnit.test.ts), [mcpP8aWritePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP8aWritePostgresIntegration.test.ts), serta pembaruan assertion `tools/list` di [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts) dan [mcpP7ReadPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), tool write khusus QA/create bug (`P8b`), MCP prompts (`P9`), tool terlarang `K6`, perubahan env Production, atau penambahan label `owner-approved`.

## Deviasi atau Catatan Implementasi

- Pada `main` (`ADR-048` / `BUG-SOURCES`), `bugService.addBugEvidenceLink` (`add_bug_evidence_link`) hanya menerima `kind = 'triage'` oleh `owner`/`admin`/`qa` dan menolak standalone `'resolution'` (evidence resolusi Developer wajib dikirim di `record_bug_resolution.evidenceLinks`). Visibilitas `K4` mengikuti batas aktual backend (`isQa || isLeader` untuk `add_bug_evidence_link`, `isDeveloper` untuk `record_bug_resolution`).
- `get_my_work_queue` melalui MCP kini menegakkan `assertWorkspaceActive` (nonmember/`support` ditolak `FORBIDDEN:` terlebih dahulu tanpa membocorkan nama/status arsip, lalu Workspace arsip ditolak `CONFLICT:`) sementara endpoint REST `GET /my-work-queue` tidak diubah.

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** Memakai ulang `requireActiveMember`, `assertTaskAccessForActor`, `claimTaskImpl`, `releaseTaskImpl`, `reassignTaskImpl`, `updateTaskImpl`, `openTaskBlocker`, `resolveTaskBlocker`, `taskDiscussionService.createTaskComment`, `taskAcceptanceCheckService.setChecked`, `featureReadinessService.createReview`, dan `bugService.createResolutionEvent`/`addBugEvidenceLink`; menyatukan `assertTaskReadable` dan `assertWorkspaceActive` di `mcpGuards.ts` untuk `mcpReadService`, `mcpWriteService`, dan `mcpServerFactory`.
- **Security & Audit (`ADR-052`):** Seluruh mutasi menulis `{ actorType: 'agent', via: 'mcp', clientId }` di transaksi PostgreSQL yang sama (tanpa menyimpan token/secret dan tanpa membuat boolean konfirmasi palsu); `archivedAt` diblokir `409 CONFLICT`; `Promise.all` concurrent `claim_subtask` teruji menghasilkan tepat 1 pemenang + 1 `CONFLICT:`.

## Verifikasi Slice P8a

- `npm --prefix packages/contracts run test` — `123 passed, 0 failed, 0 skipped` (`31 suites`, termasuk `mcpWrite.test.ts`).
- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` `built in 3.88s`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test` `25 pass / 0 fail / 4 skipped` browser unavailable, `docs:completeness` `70` baseline / `0` baru / `0` sudah beres, `eslint` `0` error / `15` warning web pra-ada, `typecheck`, `sdlc:test` `10/10`, `migrations:prod:test` `5/5`, `agent:policy:test` `22/22`, `tier:test` `5/5`, `theme:check`, `env:examples:test` `5/5`, `env:examples:check`).
- `npm --prefix apps/web run test` — `Test Files 180 passed (180)`, `Tests 1042 passed (1042)`.
- `NODE_ENV=test npm --prefix apps/api run db:migrate:test` & `NODE_ENV=test npm --prefix apps/api run test:integration` pada PostgreSQL disposable bersih bermigrasi kanonikal — **`868 passed, 0 failed, 0 skipped`** (`183 suites`, mencakup `mcpP8aUnit` `2/2`, `mcpP8aWritePostgresIntegration` `5/5`, `mcpP1bToolsPostgresIntegration`, `mcpP7ReadPostgresIntegration`, serta seluruh test MCP `P1a`–`P7`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — `Clean migration verified on disposable database qa_management_phase0_verify_35868`.
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run quality:check` — lulus (`29 changed file(s)`, `Inferred scopes: none`, `Quality evidence coverage is complete`).
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.
- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `packages/*/package.json`, `quality/**`; menunggu `CI/verify` + label `owner-approved` dari Owner).
