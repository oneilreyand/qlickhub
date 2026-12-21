# QA_KPI_DATA_P2 — Laporan Phase KD-P2 (Tindak Lanjut Bug Produksi & Tanggal PRD QA)

## Task

`QA-KPI-DATA-P2` (`AC-4.1`–`AC-4.3`, `AC-5.1`–`AC-5.3`, `AC-7.1`–`AC-7.2`): implementasi phase kedua `QA-KPI-DATA` di atas `origin/main` @ `4910d4e7` (pasca merge `P16` `PR #272`), mencakup 1 migrasi aditif ber-RLS, endpoint REST + guard `verified`, `3` tool write MCP baru (`66` → `69` aturan write, `AI-021` utuh), dan 2 komponen Atomic UI di `apps/web`.

## Outcome

1. **Migrasi Database & Model (`DATA-007` / `ADR-050`, `1` migrasi aditif):**
   - `apps/api/src/db/migrations/20261221000110-add-qa-kpi-production-followup-and-prd-milestones.cjs`:
     - Menambahkan `bugs.escape_cause`, `bugs.escape_cause_note`, `bugs.follow_up_test_case_id` (FK komposit `(workspace_id, follow_up_test_case_id)` → `test_cases(workspace_id, id)`), dan `bugs.affected_user_count`, lengkap dengan `CHECK` sumber (`production` / `user_ticket` saja) serta partial index.
     - Membuat tabel `feature_prd_qa_milestones` (FK komposit `(feature_task_id, workspace_id)` → `tasks(id, workspace_id)`, `CHECK reviewed_at >= received_at`, pair `CHECK`), dengan `ALTER TABLE public.feature_prd_qa_milestones ENABLE ROW LEVEL SECURITY;` (`DATA-007`).
   - Model `BugModel` diperbarui dan `FeaturePrdQaMilestoneModel` ditambahkan.
2. **Backend REST & Validasi:**
   - `PUT /v1/workspaces/:workspaceId/bugs/:bugId/production-follow-up` (`owner`/`admin`/`qa`), validasi Test Case pada Feature yang sama (`assertFollowUpTestCaseOnFeature`), guard `assertProductionBugFollowUpComplete` (`CONFLICT` / `409`) pada transisi `verified` di `bugMutations.ts` dan `applyRetestAttempt` (`bugRetest.ts`), serta audit `bug_activities` (`bug_updated`, `metadata.kind = 'production_follow_up'`).
   - `GET /v1/workspaces/:workspaceId/features/:featureTaskId/prd-qa`, `POST .../prd-qa/received` (`qa`), `POST .../prd-qa/reviewed` (`qa`), dan `PUT .../prd-qa/correction` (`owner`/`admin` dengan alasan wajib & penolakan tanggal masa depan / urutan terbalik), menegakkan `AUTH-013` (`assertTaskAccessForActor`) serta mencatat `task_activity` (`prd_qa_received`, `prd_qa_reviewed`, `prd_qa_milestone_corrected`).
3. **MCP Write Tools (`3` baru, `66` → `69` aturan di `MCP_WRITE_TOOL_VISIBILITY`):**
   - `update_bug_kpi_fields` (`owner`/`admin`/`qa`), `mark_prd_received` (`qa`), dan `mark_prd_reviewed` (`qa`) dengan audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`.
   - Nol tool koreksi tanggal PRD & nol field tanggal PRD pada schema MCP (`AI-021` utuh).
   - Katalog role terbaru: **Owner `116`**, **QA `100`**, **PO `89`**, **Dev `63`**, **`support`-only `8`**, arsip saja `3`.
4. **Frontend Atomic UI (`apps/web`):**
   - `ProductionBugFollowUpPanel` dipasang di `BugWorkPage.tsx` untuk Bug `production`/`user_ticket` dan memuat daftar Test Case Feature lewat `testManagementService.listTestCases`.
   - `FeaturePrdQaCard` dipasang di `TaskDetailDrawer.tsx` (`FeatureContextRail`) untuk root Feature (`!task.parentTaskId && effectiveWorkspaceId`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `KD-P2` dalam Feature [QA-KPI-DATA](../features/QA-KPI-DATA/README.md) (jalur Penuh, G0–G3 `Disetujui` Owner, Phase [PHASE-02](../features/QA-KPI-DATA/phases/PHASE-02.md)).
- **Work Readiness Assessment:** `7/16`, `Ready` untuk E2 + E3 (`KD-P2`).
- **User plan approval:** Disetujui Owner pada chat (`2026-12-21`) memilih `KD-P2` sebelum `KD-P3` dan UAT E4 Production.
- **Approval Window / high-risk decisions:** Scope terbatas pada migrasi `20261221000110`, `@qlick/contracts`, `apps/api/src/{db,modules/bugs,modules/featureSpecs,modules/mcp}`, `apps/web`, `docs/**`, `quality/manifests/QA-KPI-DATA-P2.json`, dan `TODO.md`. **PR Tier 2: Owner wajib menjalankan migrasi `20261221000110` di Production dan menambahkan label `owner-approved` sebelum merge.**
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `AC-4.1`–`AC-4.3` (tindak lanjut Bug produksi, validasi TC Feature, CHECK DB, blok `verified`) | E3 / E3 | `qaKpiDataP2ApiIntegration.test.ts` (`2/2`), `ProductionBugFollowUpPanel.test.tsx`, migrasi `up`/`undo`/`up` | Accepted for E2+E3 |
| `AC-5.1`–`AC-5.3` (tanggal PRD server-stamped, urutan/duplikat `409`, `AUTH-013`, koreksi Owner/Admin + audit) | E3 / E3 | `qaKpiDataP2ApiIntegration.test.ts` (`2/2`), `FeaturePrdQaCard.test.tsx`, `TaskDetailDrawer.test.tsx` (`48/48`) | Accepted for E2+E3 |
| `AC-7.1`–`AC-7.2` (`3` tool MCP baru, `AI-021` utuh, audit `via: 'mcp'`) | E2 + E3 / E2 + E3 | `mcpWrite.test.ts` (`142/142`), `qaKpiDataP2ApiIntegration.test.ts`, `mcpP1b`–`mcpP16` (`76/76`) | Accepted for E2+E3 |

- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `listFeatureScopedRequirementIds`, `assertTaskAccessForActor`, `ADMIN_ROLES`, `Card`/`Badge`/`Alert`/`Button`/`Input`/`Select`/`Textarea`.
  - _Duplicate/overlap:_ Tool MCP memanggil service yang sama; nol logika paralel.
  - _Obsolete/unused code & documentation:_ Memperbarui `QA-KPI-DATA/{README,breakdown,testing,phases/PHASE-02}`, `QLICKHUB-PRODUCT-MCP/{contracts,setup,testing}`, dan `TODO.md`.
  - _Boundary & best practice:_ `ENABLE ROW LEVEL SECURITY` pada `feature_prd_qa_milestones` (`dataApiLockdownMigration` `2/2`), `AUTH-013` pada `prd-qa`, `AI-021` utuh, perbaikan bug nyata `TestCaseRequirementModel.findOne` (`attributes: ['testCaseId']`).
- **Cross-layer quality gates:** Cakupan manifest mencakup `dataAccess`, `performance`, dan `ui`.

## Validation

Seluruh pemeriksaan dijalankan pada worktree `.worktrees/wt-qa-kpi-data-p2` (`feat/qa-kpi-data-p2`, DB sekali pakai PostgreSQL lokal dengan resolusi `@qlick/*` terisolasi ke worktree):

1. **`npm run build`** (`task-4515`): lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` dengan `1905 modules transformed`). Sebelumnya pada `task-4470` terdapat 4 error TS web (`BugExperiencePanel.test.tsx` kurang 4 field fixture, import `FeaturePrdQaCard.test.tsx`, `workspaceId` → `effectiveWorkspaceId` di `TaskDetailDrawer.tsx`) dan pada `task-4501` resolusi `@types/express@5.0.6` root (diperbaiki dengan symlink `apps/api/node_modules`).
2. **`npm --prefix packages/contracts run test`** (`task-4515`): **`142 passed, 0 failed, 0 skipped`** (`32 suites`).
3. **`npm run quality:test`** (`task-4515`): **`19 passed, 0 failed, 0 skipped`**.
4. **`npm --prefix apps/web run test -- --maxWorkers=2`**:
   - Run 1 (`task-4515`): `189 passed, 3 failed (1 suite error, 2 fail), 193 total files; 1129 passed, 2 failed` (worker timeout karena sleep mesin 1h30m + `TaskDetailDrawer.test.tsx` belum me-mock `prdQaService.getMilestone`).
   - Re-run 3 file (`task-4527`, setelah menambah mock `prdQaService.getMilestone -> { milestone: null }`): **`Test Files 3 passed (3), Tests 63 passed (63)`** (`5.50s`: `BugExperiencePanel` `9/9`, `SubtaskAccordionItem` `6/6`, `TaskDetailDrawer` `48/48`).
5. **Migrasi `20261221000110`** (`task-4527`): `up` (`0.011s`) → `undo` (`0.016s`) → `up` (`0.028s`) lulus pada PostgreSQL sekali pakai.
6. **Suite PostgreSQL terarah**:
   - `task-4536` (49 file): `190 passed, 2 failed, 51 cancelled` (menemukan bug nyata `bugValidation.ts` `attributes: ['id']` → `['testCaseId']`, kebutuhan subtask QA pada `featureA` untuk `AUTH-013`, serta regex nama DB `/test/` pada guard suite MCP).
   - `task-4567` (17 file pada `qa_kpi_p2_test_5616`): **`76 passed, 0 failed, 2 cancelled`** (`51.1s`) — `featureSpecApplyApiIntegration` dan seluruh `15` suite MCP PG lulus (role count `Owner 116 / PO 89 / Dev 63 / QA 100 / support 8`).
   - `task-4574` (`qa_kpi_p2_test_7228`, setelah menambah `deliveryArea: 'qa'` pada fixture subtask QA): `qaKpiDataP2ApiIntegration.test.js` **`2 passed, 0 failed, 0 skipped`** (`1.59s`).
7. **`NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations`** (`task-4574`): **`Clean migration verified on disposable database qa_management_phase0_verify_8650.`**
8. **Quality / SDLC / docs gates:** dijalankan pada commit final `feat/qa-kpi-data-p2` sebelum push (`npm run docs:check`, `npm run validate`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main`).

## Risks or follow-up

- **Migrasi Production (Tier 2 Stop Condition):** `20261221000110-add-qa-kpi-production-followup-and-prd-milestones.cjs` **belum dijalankan di Production**. Owner wajib menjalankannya sebelum merge PR Tier 2 (`ADR-029` butir 5).
- Sisa `QA-KPI-DATA`: **`KD-P3`** (Rilis per produk + gate Q3 + `list_releases` & `get_release`).
- Sisa `QLICKHUB-PRODUCT-MCP`: **UAT E4 nyata di Production** (`https://qlickhub.vercel.app/mcp`) pada client Tier A (**Antigravity**, **Claude**, **Codex**).

## Human decision summary

Phase `KD-P2` menambahkan tindak lanjut Bug produksi (wajib sebelum `verified`), pencatatan tanggal PRD QA oleh server (koreksi terbatas Owner/Admin dengan alasan audit), 3 tool write MCP (`66` → `69` aturan, `AI-021` utuh), dan 2 komponen Atomic UI dengan seluruh uji E2/E3 serta `db:verify:clean-migrations` lulus. Merge PR Tier 2 menunggu **migrasi Production `20261221000110`** dan label **`owner-approved`** dari Owner.
