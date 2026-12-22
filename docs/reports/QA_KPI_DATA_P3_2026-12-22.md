# QA_KPI_DATA_P3 — Laporan Phase KD-P3 (Rilis per Produk & Gate Q3)

## Task

`QA-KPI-DATA-P3` (`AC-6.1`–`AC-6.7`, `AC-7.1`–`AC-7.2`): implementasi phase terakhir `QA-KPI-DATA` di atas `origin/main` @ `d53d80a0` (pasca merge `KD-P2` `PR #274`), mencakup 1 migrasi aditif ber-RLS (`releases`, `release_features`, `bugs.product_release_id`), modul backend `releases` (9 endpoint REST + perhitungan server `gateOk`), auto-link `productReleaseId` pada pembuatan Bug produksi, `2` tool read-only MCP baru (`list_releases`, `get_release`; `0` write tool Rilis, `AI-021` utuh), dan halaman Atomic UI `/releases` & detail Rilis.

## Outcome

1. **Migrasi Database & Model (`DATA-007` / `ADR-050` / `RELEASE-005`, `1` migrasi aditif):**
   - `apps/api/src/db/migrations/20261222000111-create-product-releases.cjs`:
     - Tabel `releases` (`uq_releases_workspace_id`, `uq_releases_workspace_version`, CHECK `environment`, `qa_decision`, `status`, pair CHECK `qa_decision`/`po_approval`, `status <> 'released' OR released_at IS NOT NULL`, index status/rencana) + **`ENABLE ROW LEVEL SECURITY`**.
     - Tabel `release_features` (FK komposit ke `releases` dan `tasks`, unik `(release_id, feature_task_id)`) + **`ENABLE ROW LEVEL SECURITY`**.
     - Kolom nullable `bugs.product_release_id` (FK komposit `(workspace_id, product_release_id)` → `releases(workspace_id, id)`, CHECK `source = 'production' OR product_release_id IS NULL`, partial index). `bugs.release_id` (`ADR-048`) tidak disentuh.
   - Model `ReleaseModel`, `ReleaseFeatureModel`, pembaruan `BugModel` & `releaseAssociations.ts`, serta pendaftaran di `docsys.config.json` domain `"Rilis"` (`DOC-006`).
2. **Kontrak & Backend REST (`packages/contracts/src/release.ts`, `apps/api/src/modules/releases/`):**
   - `computeReleaseGateOk` (**`D-P3-1`**): `null` sebelum rilis, `true` hanya bila `qaDecision === 'go' && qaDecidedAt != null && qaDecidedAt <= releasedAt`, selain itu `false`. Tidak pernah diterima sebagai input API/MCP.
   - `9` endpoint `/v1/workspaces/:workspaceId/releases...` (+ `/eligible-features` untuk dropdown Feature berkeputusan `approved` yang belum dibatalkan).
   - `resolveProductionBugProductReleaseId` (**`D-P3-2`**) di `bugMutations.ts`: `0` Rilis → `null`, `1` Rilis → auto-fill, `>1` Rilis → `400`, sumber non-`production` dengan `productReleaseId` → `400`.
   - `AUTH-013`: daftar bug produksi ≤ 30 hari & hitungan summary difilter lewat `readableFeatureIdsForActor` untuk `dev`/`qa`.
3. **MCP Read-Only (`2` baru, `0` write tool Rilis, `AI-021` utuh):**
   - `list_releases` dan `get_release` pada `SHARED_READ_TOOLS` (semua role aktif non-`support`; `support`-only tetap `FORBIDDEN`).
   - Katalog role terbaru: **Owner `118`**, **QA `102`**, **PO `91`**, **Dev `65`**, **`support`-only `8`**, arsip saja `3`.
4. **Frontend Atomic UI (`apps/web`):**
   - `ReleaseForm`, `ReleaseDecisionPanel`, `ReleaseDetail`, `ReleasesPage`, `ReleaseDetailPage`, route `/releases`, `/releases/:releaseId`, dan `/workspaces/:workspaceId/releases/:releaseId` (**`D-P3-3`**), serta menu Sidebar `Rilis` (non-`support`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `KD-P3` dalam Feature [QA-KPI-DATA](../features/QA-KPI-DATA/README.md) (jalur Penuh, G0–G3 `Disetujui` Owner, Phase [PHASE-03](../features/QA-KPI-DATA/phases/PHASE-03.md)).
- **Work Readiness Assessment:** `8/16`, `Ready` untuk E2 + E3 (`KD-P3`; E4 runtime di Production setelah merge + migrasi).
- **User plan approval:** Approval Window `KD-P3` disetujui Owner (`ok`, `2026-12-22`) dengan `D-P3-1`–`D-P3-3`.
- **Approval Window / high-risk decisions:** Scope terbatas pada migrasi `20261222000111`, `@qlick/contracts`, `apps/api/src/{db,app.ts,modules/releases,modules/bugs,modules/mcp}`, `apps/web`, `docs/**`, `docsys.config.json`, `quality/manifests/QA-KPI-DATA-P3.json`, dan `TODO.md`. **PR Tier 2: Owner wajib menjalankan migrasi `20261222000111` di Production dan menambahkan label `owner-approved` sebelum merge.**
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `AC-6.1`–`AC-6.6` (Rilis, Feature approved-only, Go/No-Go koordinator, PO ordering `409`, rilis tanpa Go/No-Go, `gateOk` Q3, `productReleaseId` `0`/`1`/`>1`, `AUTH-013`) | E3 / E3 | `qaKpiDataP3ApiIntegration.test.ts` (`2/2`), `releaseDecisions` (`5/5`), migrasi `up→undo→up`, `dataApiLockdownMigration` (`2/2`) | Accepted for E2+E3 |
| `AC-6.7` (daftar & detail Rilis, tab Bug produksi ≤30 hari, kontrol belum ditindaklanjuti, role buttons) | E2 + E4 / E2 (E4 pending prod) | `ReleaseDetail.test.tsx`, `Sidebar.test.tsx`, `BugExperiencePanel.test.tsx`, `AppRoutes.test.tsx` (`33/33`), `build` (`1913 modules`) | Accepted for E2 (E4 pending) |
| `AC-7.1`–`AC-7.2` (`list_releases`, `get_release`, `AI-021` tanpa `gateOk`/KPI/write Rilis) | E2 + E3 / E2 + E3 | `release.test.ts` (`3/3`), `qaKpiDataP3ApiIntegration.test.ts`, `mcpP1b`–`mcpP16` (`118/102/91/65/8`) | Accepted for E2+E3 |

- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `requireActiveMember`, `readableFeatureIdsForActor`, `ADMIN_ROLES`, `Modal`, `Tabs`, `Card`, `Badge`, `Alert`, `Button`, `Checkbox`, `Input`, `Select`, `Textarea`, `EmptyState`, `Skeleton`, `BUG_SEVERITY_KPI_LABELS`.
  - _Duplicate/overlap:_ Tool MCP memanggil `releaseService` langsung; `gateOk` dihitung tunggal via `computeReleaseGateOk`.
  - _Obsolete/unused code & documentation:_ Memperbarui `QA-KPI-DATA/*`, `QLICKHUB-PRODUCT-MCP/*`, `docsys.config.json`, `packages/contracts/package.json` (`src/release.test.ts`), dan `TODO.md`.
  - _Boundary & best practice:_ `ENABLE ROW LEVEL SECURITY` pada `releases` & `release_features`, `AUTH-013` pada bug produksi di Rilis, `bugs.release_id` (`ADR-048`) utuh, nol tool tulis Rilis di MCP.
- **Cross-layer quality gates:** Cakupan manifest mencakup `dataAccess`, `performance`, dan `ui`.

## Validation

Seluruh pengujian dijalankan pada worktree `.worktrees/wt-qa-kpi-data-p3` (`feat/qa-kpi-data-p3`, DB sekali pakai PostgreSQL lokal):

1. **`npm run build`** (`task-4844`): lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` dengan `1913 modules transformed`). Sebelumnya pada `task-4817` ada 2 error tipe fixture di `qaKpiDataP3ApiIntegration.test.ts` dan pada `task-4829` 17 error prop/tipe UI (`Alert tone=`, `Select` children, `WorkspaceMemberItem`, `productReleaseId: null` di `ProductionBugFollowUpPanel.test.tsx`).
2. **`npm run quality:test`** (`task-4844`): **`19 passed, 0 failed, 0 skipped`**.
3. **`packages/contracts` test**: `task-4844` `142 passed, 0 failed` (`32 suites`); `task-4852` `release.test.js` **`3 passed, 0 failed, 0 skipped`**; `src/release.test.ts` didaftarkan ke `packages/contracts/package.json` dan dijalankan ulang di gate final (`validate` / `contracts`).
4. **`apps/web` tes terarah** (`task-4844`: `ReleaseDetail.test.tsx`, `Sidebar.test.tsx`, `BugExperiencePanel.test.tsx`, `AppRoutes.test.tsx`): **`Test Files 4 passed (4), Tests 33 passed (33)`**.
5. **Migrasi `20261222000111`** (`task-4844`): `up` (`0.035s`) → `undo` (`0.013s`) → `up` (`0.029s`).
6. **Suite PostgreSQL terarah**:
   - `task-4844`: **`160 passed, 1 failed, 0 skipped`** (`48 suites`: seluruh `5` suite `releaseDecisions`, `bugs`, `KD-P1`, `KD-P2`, `dataApiLockdownMigration` `2/2`, dan seluruh suite MCP `118/102/91/65/8` lulus; `1` gagal: fixture `reqApproved`/`reqApprovedTwo` belum ditautkan ke `TaskRequirementModel`).
   - `task-4852` (`qa_kpi_p3_test_8693`): `qaKpiDataP3ApiIntegration.test.js` **`2 passed, 0 failed, 0 skipped`** (`920.9ms`).
7. **`NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations`** (`task-4852`): **`Clean migration verified on disposable database qa_management_phase0_verify_10188.`**
8. **Quality / SDLC / docs gates:** dijalankan pada commit final sebelum push (`npm --prefix packages/contracts run test`, `npm run docs:check`, `npm run validate`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main`).

## Risks or follow-up

- **Migrasi Production (Tier 2 Stop Condition):** `20261222000111-create-product-releases.cjs` **belum dijalankan di Production**. Owner wajib menjalankannya (beserta `SequelizeMeta` jika manual di Supabase SQL Editor) sebelum merge PR Tier 2 (`ADR-029` butir 5).
- **Gap E4:** halaman `/releases` dan detail Rilis belum diuji di browser Production / Playwright E2E; dicatat jujur untuk tahap `G5`/`G6`.
- **Langkah berikutnya setelah merge `KD-P3`:** UAT E4 nyata di Production (`https://qlickhub.vercel.app/mcp` dan `/releases`) untuk menutup `G5`/`G6` **`QA-KPI-DATA`** dan **`QLICKHUB-PRODUCT-MCP`** sekaligus.

## Human decision summary

Phase `KD-P3` melengkapi `QA-KPI-DATA` dengan entitas Rilis per produk ber-RLS, perhitungan server `gateOk` Q3 (`D-P3-1`), auto-link `productReleaseId` (`D-P3-2`), UI `/releases` (`D-P3-3`), serta `2` tool read-only MCP (`list_releases`, `get_release`; Owner `118`, QA `102`, PO `91`, Dev `65`, `support` `8`, `AI-021` utuh). Merge PR Tier 2 menunggu **migrasi Production `20261222000111`** dan label **`owner-approved`**.
