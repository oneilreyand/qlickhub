# Laporan Implementasi QLICKHUB-PRODUCT-MCP Slice P6 (Bantuan Assign Planner & Cek Bentrok `K9 = a`)

## Task

QLICKHUB-PRODUCT-MCP Slice `P6` (`AC-5.1`, `AC-5.2`): mengimplementasikan tool `READ_ONLY` `find_available_assignees` dan `check_assignment_conflict` untuk Planner pada server MCP `/mcp` (Opsi A `0` migrasi database baru), dengan pencocokan spesialisasi `deliveryArea` + flag legacy tak terklasifikasi, deteksi bentrok jadwal + beban unscheduled bebas poin/cuti (`K9 = a`), redaksi lintas Workspace (`AUTH-011`), serta validasi keaktifan `assigneeId`.

## Outcome

Katalog **v1 Planner (`10` tools)** kini lengkap di balik guard `K4` (tetap passthrough di balik `MCP_OAUTH_ENABLED=false`):

- **Kontrak & helper kanonis (`packages/contracts/src/mcpGrooming.ts`):**
  - Menambahkan helper murni `memberSupportsDeliveryArea` (menggunakan ulang `developerSupportsDeliveryArea`), `McpFindAvailableAssigneesInputSchema`, `McpAvailableAssigneeCandidateSchema` (`.strict()` tanpa `weeklyPoints`/`timeOff`), `McpFindAvailableAssigneesResultSchema`, `McpCheckAssignmentConflictInputSchema`, dan `McpCheckAssignmentConflictResultSchema` (`117/117` contract tests di `29 suites`, `mcpGrooming.test.ts` diperluas).
- **Layanan Planner & redaksi `AUTH-011` (`apps/api/src/modules/mcp/mcpGroomingService.ts`):**
  - `findAvailableAssignees`: menegakkan `requirePlannerMember`, memanggil `capacityService.getTeamCapacityTimeline` (`scope: 'all'` default atau `'workspace'`), menyaring kandidat `dev`/`qa` sesuai `memberSupportsDeliveryArea` (serta menandai legacy `dev` tanpa spesialisasi lewat `hasUnclassifiedSpecialty: true`), mengonversi item bentrok menggunakan aturan `AssignmentConflictItemSchema` agar item `isRedacted: true` membuang `id`/`workspaceId`/`title`/`deliveryArea`/`status`, mengurutkan kandidat berdasarkan bentrok paling sedikit lalu klasifikasi spesialisasi & beban unscheduled, tanpa membocorkan poin kapasitas atau jadwal cuti (`K9 = a`).
  - `checkAssignmentConflict`: menegakkan `requirePlannerMember`, memverifikasi `assigneeId` merupakan active non-`support` member di Workspace target (mencegah probing user Workspace lain/expired via UUID acak), lalu memanggil `capacityService.previewAssignmentConflict` sehingga hasil identik dengan `POST /v1/workspaces/:workspaceId/capacity/assignment-preview` dan bersifat advisory (`advisoryOnly: true`, `FLOW-007`).
- **Registrasi MCP & guard `K4` (`apps/api/src/modules/mcp/mcpServerFactory.ts`):**
  - Mendaftarkan `find_available_assignees` dan `check_assignment_conflict` dengan anotasi `READ_ONLY` di dalam blok `plannerWorkspaces.length > 0` (`K4`), serta memperbarui `mcpP1bToolsPostgresIntegration.test.ts` menjadi 10 tool Planner.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build (slice `P6`, G3 Breakdown disetujui Owner 2026-12-15), Feature Folder [`docs/features/QLICKHUB-PRODUCT-MCP/`](../features/QLICKHUB-PRODUCT-MCP/README.md) · [`PHASE-06.md`](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-06.md).
- **Work Readiness Assessment:** `6/16`, `Ready` (`<= 8/16` per G3 Breakdown; `0` migrasi DB baru).
- **User plan approval:** Owner menyetujui rencana, rekomendasi Opsi A (Keputusan 1 & 2), & Approval Window `P6` (`ok jalankan`, 2026-12-16) setelah PR `#196` (`P3`) ter-merge ke `main`.
- **Approval Window / high-risk decisions:** Baseline `origin/main` @ `b75bd424`; worktree bersih `.worktrees/wt-mcp-p6-assign` (`feat/mcp-p6-assign`) setelah membersihkan worktree & branch merged `P3`; dibatasi pada `packages/contracts/src/mcpGrooming*`, `apps/api/src/modules/mcp/**`, docs/manifest/TODO/laporan; di luar cakupan: perubahan `/v1/capacity/*` atau `K9 = a`, migrasi DB, aktivasi `MCP_OAUTH_ENABLED=true`, label `owner-approved`.
- **Agent capability and access:** Executor memverifikasi full build, `validate`, `contracts` (`117/117`), `web` (`1040/1040`), `quality:test` (`19/19`), full `apps/api test:integration` (`854/854` pada `179 suites`) pada DB PostgreSQL disposable bermigrasi kanonikal (dibersihkan via `dropdb` saat exit), dan `migrations:prod:check`. Executor tidak mengaktifkan Production flags maupun menambahkan `owner-approved`.
- **AC-to-evidence matrix:**

| Acceptance Criterion                                                                   | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                                                                                                                                 | Verification status |
| -------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| AC-5.1 Kandidat sesuai spesialisasi, tanda bentrok, tanpa poin/kapasitas (`K9 = a`)    | E2 + E3 / E3                               | `mcpGrooming.test.ts`, `mcpP6Unit.test.ts` (2/2), `mcpP6AssignPostgresIntegration.test.ts`: `backend` mencakup `backend`+`fullstack`+`unclassifiedSpecialty`, `qa` khusus QA, 0 `weeklyPoints`/`timeOff` di JSON | Accepted            |
| AC-5.2 Hasil = `assignment-preview`, redaksi `AUTH-011`, advisory (`FLOW-007`), & `K4` | E3 / E3                                    | `mcpP6AssignPostgresIntegration.test.ts`: parity field-for-field dengan `POST /v1/workspaces/:id/capacity/assignment-preview`, redaksi penuh tanpa ID/Workspace asing, `publish_feature` sukses meski bentrok    | Accepted            |

- **Evidence outcomes:** Seluruh suite E2–E3 lulus penuh pada percobaan pertama (`854/854` API PG disposable di `179` suite termasuk `40/40` test MCP lintas `P1a`–`P6`, `117/117` contracts, `1040/1040` web di `180` file, `19/19` quality).
- **Change Impact Map:** Module (`packages/contracts`, `apps/api/src/modules/mcp/**`). Tidak ada perubahan route `/v1/*`, tidak ada perubahan UI, dan `0` migrasi DB.
- **Decision Snapshot:** Memilih Opsi A untuk konsistensi aturan `dev` legacy tanpa spesialisasi dengan `taskLifecycle.ts`/`featureSpecAiService.ts` (ditandai `hasUnclassifiedSpecialty`) serta Opsi A validasi keaktifan `assigneeId` non-`support` di Workspace target sebelum `previewAssignmentConflict` untuk menutup enumerasi jadwal lintas Workspace.
- **Agent handoff and independent verification:** Baseline `b75bd424` -> PR **Tier 2** menuju `origin/main` (`--auto --merge`, menunggu `CI/verify` + `owner-approved`).
- **Quality review (`§2A.H`):**
  - _Scope & method:_ Review skema ketat `.strict()`, pencocokan `memberSupportsDeliveryArea`, redaksi `AUTH-011`, serta eksekusi E2/E3 PostgreSQL.
  - _Reuse & DRY:_ Memakai ulang `developerSupportsDeliveryArea`, `AssignmentConflictItemSchema`, `AssignmentConflictPreviewResponseSchema`, `capacityService.getTeamCapacityTimeline`, `capacityService.previewAssignmentConflict`, `requirePlannerMember`, dan `WorkspaceMemberModel` default scope; _resolved_.
  - _Duplicate / overlap:_ Tidak ada aturan kapasitas atau jadwal paralel di luar `capacityService`; _none found_.
  - _Obsolete / unused code:_ Worktree merged `.worktrees/wt-mcp-p3-publish` dan branch `feat/mcp-p3-publish` dibersihkan bersih; _resolved_.
  - _Boundary & best-practice:_ Item teredaksi di `find_available_assignees` membuang ID/Workspace, non-member/`support`/expired `assigneeId` ditolak sebelum query subtask, `Dev` murni ditolak `K4` `-32602`, dan `PO/Dev` hybrid ditolak `FORBIDDEN:`; _resolved_.
  - _Regression evidence:_ Full `test:integration` (`854/854`), `contracts` (`117/117`), `web` (`1040/1040`), `quality:test` (`19/19`), dan `validate` lulus 100%; _resolved_.
- **Cross-layer quality gates:** Konsumsi read-only `capacityService` atas query terindeks `assignee_id` & `workspace_members`, tanpa perubahan UI maupun AI.

## Source of truth and impact

- **Applicable SSoT:** [`docs/1_ARCHITECTURE.md`](../1_ARCHITECTURE.md), [`docs/2_WORKFLOW_AND_ROLES.md`](../2_WORKFLOW_AND_ROLES.md), [`docs/4_AGENT_DEV_GUIDELINES.md`](../4_AGENT_DEV_GUIDELINES.md), [`docs/features/QLICKHUB-PRODUCT-MCP/README.md`](../features/QLICKHUB-PRODUCT-MCP/README.md), [`docs/features/QLICKHUB-PRODUCT-MCP/solution.md`](../features/QLICKHUB-PRODUCT-MCP/solution.md), [`docs/features/QLICKHUB-PRODUCT-MCP/contracts.md`](../features/QLICKHUB-PRODUCT-MCP/contracts.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-011`, `FLOW-007`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `memberSupportsDeliveryArea`, `McpFindAvailableAssignees*`, `McpCheckAssignmentConflict*`, `findAvailableAssignees`, `checkAssignmentConflict`, dan 2 tool `READ_ONLY` (`find_available_assignees`, `check_assignment_conflict`). Route `/v1/*` dan schema DB tidak berubah.
- **Authorization impact:** Wajib token OAuth 2.1 `mcp` + Planner aktif di Workspace target; non-Planner disaring `K4` (`-32602`), hybrid di Workspace non-Planner `FORBIDDEN:`, `assigneeId` wajib active non-`support` member Workspace, dan bentrok lintas Workspace teredaksi `AUTH-011` tanpa poin (`K9 = a`).
- **Migration risk:** None (`0` migrasi baru; `migrations:prod:check` sinkron `20261215000108-create-mcp-oauth-store.cjs`).

## Changed files

- `packages/contracts/src/mcpGrooming.ts`, `packages/contracts/src/mcpGrooming.test.ts` — helper & kontrak `P6` + unit test `K9 = a`.
- `apps/api/src/modules/mcp/mcpGroomingService.ts`, `mcpServerFactory.ts` — `findAvailableAssignees`, `checkAssignmentConflict`, dan registrasi 2 tool `READ_ONLY` di bawah guard `K4`.
- `apps/api/src/modules/mcp/__tests__/mcpP6Unit.test.ts`, `mcpP6AssignPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts` — unit & PG integration tests `AC-5.1`/`AC-5.2` serta pembaruan daftar `10` tool Planner.
- `docs/features/QLICKHUB-PRODUCT-MCP/{contracts.md,README.md,breakdown.md,testing.md,phases/PHASE-06.md}`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P6.json`, dan laporan ini.

## Validation

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` Vite `1878` modul; exit `0`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test` `25 pass / 0 fail / 4 skipped (# browser unavailable)`, `docs:completeness` `71` baseline / `0 baru`, `eslint` `0` error & `15` warning web pra-ada, `typecheck`, `sdlc:test` `10/10`, `migrations:prod:test` `5/5`, `agent:policy:test` `22/22`, `tier:test` `5/5`, `theme:check`, `env:examples:test` `5/5`, `env:examples:check`).
- `npm --prefix packages/contracts run test` — `117 passed, 0 failed, 0 skipped` (`29 suites`).
- `npm --prefix apps/web run test` — `180 passed (180)` file, `1040 passed (1040)` test.
- `npm --prefix apps/api run test:integration` (DB PostgreSQL disposable bersih bermigrasi kanonikal) — `854 passed, 0 failed, 0 skipped` (`179 suites`, termasuk `40/40` test MCP `P1a`+`P1b`+`P2`+`P3`+`P6`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.

## Risks or follow-up

- Endpoint `/mcp` tetap passthrough (`404`) sampai `MCP_OAUTH_ENABLED=true` diaktifkan pada tahap **`P4/P5`** (`setup.md`, konfigurasi env Preview/Staging/Production, dan UAT client Tier A `Antigravity`, `Claude`, `Codex`).

## Human decision summary

Slice `P6` melengkapi katalog **v1 Planner (`10` tools)** tanpa migrasi DB baru, menjaga `K9 = a` & redaksi `AUTH-011` serta parity penuh dengan `POST /v1/workspaces/:id/capacity/assignment-preview`, dan lulus `854/854` di PostgreSQL disposable. PR **Tier 2** menunggu `CI/verify` dan label `owner-approved` dari Owner (`AI-020`), lalu siap masuk ke tahap **`P4/P5`** (finalisasi `setup.md` & UAT client).

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`P1a` #190, `P1b` #193, `P2` #194, & `P3` #196 merged; `P6` built & verified pada `feat/mcp-p6-assign`, siap PR Tier 2; lanjut `P4/P5` setup & UAT client).
