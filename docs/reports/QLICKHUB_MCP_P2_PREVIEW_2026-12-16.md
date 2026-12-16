# Laporan Implementasi QLICKHUB-PRODUCT-MCP Slice P2 (Grooming Preview & Bounded Read Konteks Folder/Spec)

## Task

QLICKHUB-PRODUCT-MCP Slice `P2` (`AC-2.1`): mengimplementasikan kontrak kanonis dan 3 tool read-only Planner (`list_feature_folders`, `get_feature_spec`, `preview_groomed_feature`) pada server MCP `/mcp` terfilter `K4`, dengan validasi field wajib/jadwal, redaksi bentrok lintas-Workspace (`AUTH-011`), dan `0` migrasi database maupun mutasi domain.

## Outcome

Planner (`Owner`, `Admin`, `PO`) kini dapat menelusuri folder aktif 2-level Workspace, membaca Feature Spec terikat riwayat versi, dan meninjau kelengkapan payload grooming + bentrok jadwal sebelum `publish_feature` (`P3`), semuanya tetap nonaktif di balik `MCP_OAUTH_ENABLED=false`:

- **Kontrak & validator domain bersama (`packages/contracts/src/mcpGrooming.ts`):**
  - Menambahkan `McpListFeatureFoldersInputSchema`, `McpGetFeatureSpecInputSchema`, `McpGroomedFeaturePreviewInputSchema`, `McpGroomedFeaturePreviewResultSchema`, serta helper murni `evaluateGroomedFeatureDraft`.
  - Memakai ulang `FeatureSpecPlanSchema`, `FeatureSpecPrdSchema`, `FeatureSpecTasksSchema`, `evaluateFeatureSpecSection`, `DateStringSchema`, `getTaskScheduleValidationIssue`, dan `AssignmentConflictPreviewResponseSchema` (`4/4` unit test baru di `mcpGrooming.test.ts`; total `115/115` contract tests).
- **Service & registrasi MCP (`apps/api/src/modules/mcp/mcpGroomingService.ts`, `mcpServerFactory.ts`):**
  - `list_feature_folders`: menegakkan `requirePlannerMember` (`requireActiveMember` + `isPlanner`) lalu memanggil `folderService.getFolderTree(workspaceId, false)` (hanya folder aktif non-arsip, maks 2 level).
  - `get_feature_spec`: menegakkan `requirePlannerMember` (membatasi akses baca Planner pada v1) lalu memanggil `featureSpecService.getById(workspaceId, specId, actorId)` (bounded `recentVersions` <= 5, menolak spec lintas Workspace).
  - `preview_groomed_feature`: menegakkan `requirePlannerMember`, memvalidasi Workspace arsip (`workspace.archivedAt`), `folderId` aktif dalam Workspace, kelengkapan field & konsistensi jadwal (`evaluateGroomedFeatureDraft`), keaktifan assignee dalam satu query batched (`WorkspaceMemberModel.findAll`), serta mengevaluasi bentrok jadwal tiap subtask `assigned` melalui `capacityService.previewAssignmentConflict` (`AUTH-011` redacted, advisory saja). Mengembalikan `{ readOnly: true, valid, readyToPublish, missingFields, validationErrors, completeness, summary, assignmentConflicts }` tanpa menulis satu pun baris domain.
  - Didaftarkan pada `buildMcpServer` di dalam guard `K4` (`plannerWorkspaces.length > 0`) sehingga Developer/QA serta PO yang hanya berada di Workspace arsip tidak melihat maupun memanggil tool Planner.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build (slice `P2`, G3 Breakdown disetujui Owner 2026-12-15), Feature Folder [`docs/features/QLICKHUB-PRODUCT-MCP/`](../features/QLICKHUB-PRODUCT-MCP/README.md) · [`PHASE-02.md`](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-02.md).
- **Work Readiness Assessment:** `6/16`, `Ready` (`<= 8/16` per G3 Breakdown; 0 migrasi baru).
- **User plan approval:** Owner menyetujui rencana & Approval Window `P2` (`setuju`, 2026-12-16) setelah PR `#193` (`P1b`) ter-merge ke `main`.
- **Approval Window / high-risk decisions:** Baseline `origin/main` @ `9c225be8`; worktree bersih `.worktrees/wt-mcp-p2-preview` (`feat/mcp-p2-preview`) setelah menghapus worktree & branch merged `P1b`; dibatasi pada `packages/contracts/src/**`, `apps/api/src/modules/mcp/**`, docs/manifest/TODO/laporan; di luar cakupan: mutasi domain `P3`/`P6`, migrasi DB, env Production, label `owner-approved`.
- **Agent capability and access:** Executor memverifikasi full build, `validate`, `contracts` (`115/115`), `web` (`1035/1035`), `quality:test` (`19/19`), serta `apps/api` `test:integration` penuh (`844/844`) pada DB PostgreSQL disposable bermigrasi kanonikal (dibersihkan lewat `dropdb` pada exit), dan `migrations:prod:check`. Executor tidak mengaktifkan Production flags maupun menambahkan `owner-approved`.
- **AC-to-evidence matrix:**

| Acceptance Criterion                                                 | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                                                                                                                            | Verification status |
| -------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| AC-2.1 Grooming preview: field hilang & ringkasan tanpa write domain | E2 + E3 / E3                               | `mcpGrooming.test.ts` (4/4), `mcpP2Unit.test.ts` (3/3), `mcpP2GroomingPostgresIntegration.test.ts` (draft tidak lengkap & lengkap, assertion count 5 tabel sebelum = sesudah pada PG disposable)            | Accepted            |
| AUTH-011 & folder/arsip checks pada preview                          | E3 / E3                                    | `mcpP2GroomingPostgresIntegration.test.ts`: bentrok di `privateWs` teredaksi (`isRedacted: true`, tanpa judul/nama Workspace ketiga), folder asing/arsip & Workspace arsip ditandai `readyToPublish: false` | Accepted            |
| AC-1.2 & K4 Isolasi akses Planner vs Dev & hybrid multi-Workspace    | E3 / E3                                    | `mcpP2GroomingPostgresIntegration` (Dev ditolak `K4` `-32602`, hybrid PO/Dev mengakses Workspace Dev ditolak `FORBIDDEN:`) & `mcpP1bToolsPostgresIntegration` (7 tool Planner vs 3 tool Dev)                | Accepted            |

- **Evidence outcomes:** Semua suite E2–E3 lulus (`844/844` API PG disposable, `115/115` contracts, `1035/1035` web, `19/19` quality). Catatan jujur eksekusi lokal: run awal pada `qa_management_test` bersama gagal di `dataApiLockdownMigration` karena sisa eksekusi terdahulu `requirementCodeMigrationIntegration` (`requirement_code_renames` tanpa RLS), dan satu run awal paralel sempat terkena race `ticketApiIntegration` (`9 !== 8`); eksekusi akhir pada DB disposable bersih bermigrasi kanonikal menghasilkan **`844 passed, 0 failed, 0 skipped`** penuh.
- **Change Impact Map:** Module (`packages/contracts`, `apps/api/src/modules/mcp/**`). Tidak ada perubahan route `/v1/*`, tidak ada perubahan UI, dan tidak ada migrasi DB baru (`0` migrasi).
- **Decision Snapshot:** Mengikuti Opsi A (tepat 3 tool sesuai `contracts.md` `P2` + kontrak bersama di `@qlick/contracts`) agar cakupan tetap ramping dan siap dipakai ulang di `P3` (`publish_feature`). Rollback aman dengan revert PR atau mempertahankan `MCP_OAUTH_ENABLED=false`.
- **Agent handoff and independent verification:** Baseline `9c225be8` -> PR **Tier 2** menuju `origin/main` (`--auto --merge`, menunggu `CI/verify` + `owner-approved`).
- **Quality review (`§2A.H`):**
  - _Scope & method:_ Review kontrak `@qlick/contracts`, service `mcpGroomingService.ts`, boundary schema `fromJsonSchema`, dan eksekusi test E2/E3.
  - _Reuse & DRY:_ Memakai ulang `evaluateFeatureSpecSection`, `getTaskScheduleValidationIssue`, `folderService.getFolderTree`, `featureSpecService.getById`, `capacityService.previewAssignmentConflict`, `requireActiveMember`, dan `isPlanner`; _resolved_.
  - _Duplicate / overlap:_ Tidak ada duplikasi rule completeness, schedule, maupun redaksi bentrok; _none found_.
  - _Obsolete / unused code:_ Tidak ada file lama tersisa; worktree `P1b` yang sudah ter-merge dibersihkan bersih; _resolved_.
  - _Boundary & best-practice:_ Assignee membership lookup dibatch (`Op.in`), conflict check di-cache per `(assigneeId, startDate, dueDate)` per call, semua input divalidasi AJV + Zod sebelum query DB; _resolved_.
  - _Regression evidence:_ Lulus penuh (`844/844` API PG disposable, `115/115` contracts, `1035/1035` web); _resolved_.
- **Cross-layer quality gates:** Read-only terhadap tabel berindeks yang sudah ada (tanpa N+1 loop untuk cek anggota), tanpa perubahan UI dan tanpa perubahan modul AI (`AI-001` tidak berubah di `P2`).

## Source of truth and impact

- **Applicable SSoT:** [`docs/1_ARCHITECTURE.md`](../1_ARCHITECTURE.md), [`docs/2_WORKFLOW_AND_ROLES.md`](../2_WORKFLOW_AND_ROLES.md), [`docs/4_AGENT_DEV_GUIDELINES.md`](../4_AGENT_DEV_GUIDELINES.md), [`docs/adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md`](../adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md), [`docs/adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md`](../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md), [`docs/features/QLICKHUB-PRODUCT-MCP/README.md`](../features/QLICKHUB-PRODUCT-MCP/README.md), [`docs/features/QLICKHUB-PRODUCT-MCP/contracts.md`](../features/QLICKHUB-PRODUCT-MCP/contracts.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-011`, `FLOW-007`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah kontrak `Mcp*Preview*` di `@qlick/contracts` dan 3 tool MCP read-only Planner (`list_feature_folders`, `get_feature_spec`, `preview_groomed_feature`). Tidak mengubah endpoint `/v1/*` maupun schema DB.
- **Authorization impact:** Wajib token OAuth 2.1 `mcp` + membership aktif ber-role Planner (`owner`/`admin`/`po`) di Workspace target; `tools/list` terfilter `K4`; redaksi `AUTH-011` dipertahankan untuk bentrok lintas Workspace.
- **Migration risk:** None (`0` migrasi baru; `migrations:prod:check` sinkron `20261215000108-create-mcp-oauth-store.cjs`).

## Changed files

- `packages/contracts/src/mcpGrooming.ts`, `packages/contracts/src/index.ts`, `packages/contracts/src/mcpGrooming.test.ts`, `packages/contracts/package.json` — skema kontrak `P2`, validator `evaluateGroomedFeatureDraft`, dan 4 unit test.
- `apps/api/src/modules/mcp/mcpGroomingService.ts` — logic `listPlannerFeatureFolders`, `getPlannerFeatureSpec`, dan `previewGroomedFeature`.
- `apps/api/src/modules/mcp/mcpServerFactory.ts` — mendaftarkan 3 tool `P2` di bawah guard `K4` Planner.
- `apps/api/src/modules/mcp/__tests__/mcpP2Unit.test.ts` — 3 unit test validasi input tanpa DB.
- `apps/api/src/modules/mcp/__tests__/mcpP2GroomingPostgresIntegration.test.ts` — 3 integration test PG E2E (folders, spec, preview + `AUTH-011` + zero writes + `K4` + Dev/nonmember denial).
- `apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts` — pembaruan daftar 7 tool Planner pada assertion `tools/list`.
- `docs/features/QLICKHUB-PRODUCT-MCP/{contracts.md,README.md,breakdown.md,testing.md,phases/PHASE-02.md}`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P2.json`, dan laporan ini.

## Validation

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` Vite `1878` modul; exit `0`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test` `25 pass / 0 fail / 4 skipped (# browser unavailable)`, `docs:completeness` `71` baseline / `0 baru`, `eslint` `0` error & `15` warning web pra-ada, `typecheck`, `sdlc:test`, `tier:test`, `theme:check`, `migrations:prod:test`).
- `npm --prefix packages/contracts run test` — `115 passed, 0 failed, 0 skipped` (`29 suites`).
- `npm --prefix apps/web run test` — `179 passed (179)` file, `1035 passed (1035)` test.
- `npm --prefix apps/api run test:integration` (DB disposable bersih bermigrasi kanonikal) — `844 passed, 0 failed, 0 skipped` (`175 suites`, termasuk `dataApiLockdownMigration` & `30/30` test MCP `P1a`+`P1b`+`P2`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.

## Risks or follow-up

- Endpoint `/mcp` tetap passthrough (`404`) sampai `MCP_OAUTH_ENABLED=true` diaktifkan pasca slice publish (`P3`), helper assign (`P6`), dan UAT Preview/Production (`P4/P5`).
- Slice berikutnya adalah meminta Approval Window **`P3`** (`publish_feature` atomik + idempotency receipt + audit `actor=agent, via=mcp`).

## Human decision summary

Slice `P2` memenuhi `AC-2.1` dan `AUTH-011` tanpa migrasi DB atau mutasi domain, serta lulus penuh pada DB disposable PostgreSQL (`844/844`). PR **Tier 2** menunggu `CI/verify` dan label `owner-approved` dari Owner (`AI-020`), lalu siap lanjut ke Approval Window `P3`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`P1a` PR #190 & `P1b` PR #193 merged; `P2` built & verified pada `feat/mcp-p2-preview`, siap PR Tier 2; lanjut `P3` publish atomik).
