# QA-KPI-DATA — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, QA-011, QA-012, RELEASE-005, AI-021

Status: Disetujui G2 2026-12-17. KD-P1 sesuai implementasi (migrasi `20261217000109`). Nama kolom bisa disesuaikan saat build bila inspeksi kode menemukan konflik;
perubahan dicatat di phase.

## Data and relations

**KD-P1** (migrasi aditif):

- `test_cases.critical_risk` boolean NOT NULL default `false`; ikut snapshot `test_case_versions`.
- `bugs.scope` enum `in_scope | out_of_scope`, nullable (bug lama). Service mewajibkan nilai untuk bug baru
  dari QA/Owner/Admin dan saat triase `accept`.
- Severity: **tanpa perubahan data**. Label tampilan di `lib/utils/bugLabels.ts` dan deskripsi MCP.

**KD-P2:**

- `bugs.escape_cause` enum `no_test_case | test_case_not_executed | test_case_inaccurate |
data_environment_difference | outside_qa_scope | other`, nullable; `bugs.escape_cause_note` text;
  `bugs.follow_up_test_case_id` FK komposit `(workspace_id, follow_up_test_case_id)` → `test_cases`;
  `bugs.affected_user_count` integer ≥ 0. CHECK: keempatnya NULL bila `source NOT IN ('production','user_ticket')`.
- Tabel `feature_prd_qa_milestones` (satu baris per Feature): `workspace_id`, `feature_task_id` (unik),
  `received_at`, `received_by`, `reviewed_at`, `reviewed_by`, timestamps. CHECK `reviewed_at >= received_at`.
  Koreksi Owner/Admin dicatat di `task_activities` (nilai lama, baru, alasan).

**KD-P3:**

- Tabel `releases`: `id`, `workspace_id`, `version` (unik per Workspace), `environment`
  (`staging | production`), `planned_release_date` (date), `released_at` (timestamptz, nullable),
  `qa_coordinator_id`, `qa_decision` (`go | no_go`, nullable), `qa_decision_note`, `qa_decided_at`,
  `po_approved_by`, `po_approved_at`, `status` (`draft | decided | released | cancelled`), `created_by`,
  timestamps.
- Tabel `release_features`: `release_id`, `feature_task_id`, `workspace_id`, unik `(release_id, feature_task_id)`.
- `bugs.product_release_id` FK komposit → `releases`, hanya untuk `source = 'production'`. `bugs.release_id`
  (→ `release_decisions`, ADR-048) tidak berubah.
- **Tidak disimpan:** `gateOk`, hari ke-, jumlah bug per Rilis — semuanya dihitung saat dibaca.

## API and executable contract

Contract `packages/contracts/src/testManagement.ts`, `bug.ts`, `release.ts` (baru), `mcpWrite.ts`, `mcpRead.ts`.

- `POST /v1/workspaces/:workspaceId/test-cases` dan `PATCH /v1/workspaces/:workspaceId/test-cases/:testCaseId`
  (ada): + `criticalRisk`. `GET /v1/workspaces/:workspaceId/test-cases` (ada): query + `criticalRisk`.
- `POST /v1/workspaces/:workspaceId/bugs` (ada): + `scope`. `POST /v1/workspaces/:workspaceId/bugs/:bugId/triage`
  (ada): `accept` + `scope`. `PATCH /v1/workspaces/:workspaceId/bugs/:bugId` (ada): + `scope`.
  `GET /v1/workspaces/:workspaceId/bugs` dan `GET /v1/me/bugs` (ada): query + `scope` (`in_scope`, `out_of_scope`,
  atau `unset` untuk bug tanpa scope). `POST /v1/workspaces/:workspaceId/tickets/:number/to-bug` (ada): + `scope` wajib.
- `PUT /v1/workspaces/:workspaceId/bugs/:bugId/production-follow-up` (baru, KD-P2): `{ escapeCause,
escapeCauseNote?, followUpTestCaseId?, affectedUserCount? }`. Retest yang membuat bug `verified` menolak
  (409) bila data ini belum lengkap untuk bug `production`/`user_ticket`.
- `POST /v1/workspaces/:workspaceId/features/:featureTaskId/prd-qa/received` dan
  `POST /v1/workspaces/:workspaceId/features/:featureTaskId/prd-qa/reviewed` (baru, tanpa body tanggal);
  `PUT /v1/workspaces/:workspaceId/features/:featureTaskId/prd-qa/correction` (baru, Owner/Admin:
  `{ field, value, reason }`); `GET /v1/workspaces/:workspaceId/features/:featureTaskId/prd-qa` (baru).
- `GET|POST /v1/workspaces/:workspaceId/releases`, `GET /v1/workspaces/:workspaceId/releases/eligible-features`, `GET|PATCH /v1/workspaces/:workspaceId/releases/:releaseId`,
  `POST /v1/workspaces/:workspaceId/releases/:releaseId/features`,
  `DELETE /v1/workspaces/:workspaceId/releases/:releaseId/features/:featureTaskId`,
  `POST /v1/workspaces/:workspaceId/releases/:releaseId/qa-decision`,
  `POST /v1/workspaces/:workspaceId/releases/:releaseId/po-approval`,
  `POST /v1/workspaces/:workspaceId/releases/:releaseId/released` (baru, KD-P3). Respons detail memuat
  `gateOk`, fitur, dan bug produksi ≤ 30 hari dengan `daysSinceRelease`.
- MCP (`/mcp`): `create_test_case` (+`criticalRisk`), `update_test_case` (baru), `create_bug` dan
  `triage_bug` (+`scope`), `update_bug_kpi_fields` (baru: `scope`, `severity`, `escapeCause`,
  `escapeCauseNote`, `followUpTestCaseId`, `affectedUserCount`), `mark_prd_received`, `mark_prd_reviewed`
  (baru), `list_releases`, `get_release` (baru, read). Daftar field terlarang `AI-021` diuji di
  `packages/contracts/src/mcpWrite.test.ts`.

## Boundary notes

Terdampak: modul `testManagement`, `bugs`, `tickets` (bila "Jadikan bug" memakai `createBug`),
`releaseDecisions` (dibaca), `mcp`, modul baru `releases`; web: tab Test Case, form/panel bug, halaman
Feature, halaman Rilis baru. Tidak terdampak: gate readiness per Feature (`RELEASE-001`), QA sign-off dan
keputusan rilis per Feature, `AUTH-013`. F4 (UAT/deploy/smoke) dan SIMPLE-UI P8b kelak membaca `releases`.
