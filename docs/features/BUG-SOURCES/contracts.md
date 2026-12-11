# BUG-SOURCES — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, AUTH-013, DATA-005

Status: Disetujui G2 2026-12-08. Nama kolom final BI-P1 di bawah.

## Data and relations

Migrasi aditif pada `bugs` (BI-P1):

- `source` enum `dev_finding | qa_test | production | user_ticket`, NOT NULL. Backfill: `production` bila
  `environment = 'production'`, selain itu `qa_test`.
- `environment` menambah `development`.
- `status` menambah `needs_triage` dan `rejected`; `triage_outcome` enum `duplicate | not_a_bug` (wajib
  bila `rejected`), `duplicate_of_bug_id` (FK `bugs`, Feature sama, wajib bila `duplicate`),
  `triage_note`, `triaged_by`, `triaged_at`.
- `release_id` nullable, FK komposit `(workspace_id, release_id)` ke `release_decisions`, hanya untuk
  `source = 'production'` (CHECK `ck_bugs_release_production`); service menolak keputusan rilis yang
  `rejected`, dibatalkan, atau milik Feature lain (PRD §7).
- `requirement_id` dan `assignee_id` menjadi nullable dengan CHECK: boleh NULL hanya bila
  `status IN ('needs_triage','rejected')`, atau (`requirement_id` saja) bila `source IN ('production','user_ticket')`.
- `ck_bugs_lifecycle_timestamps` diperluas untuk dua status baru (tanpa `resolved_at`/`verified_at`).
- Indeks `(workspace_id, status, source)` untuk Bug Hub.

## API and executable contract

Contract `packages/contracts/src/bug.ts`:

- `BugSourceSchema`, `BugTriageOutcomeSchema`; `BugEnvironmentSchema` + `development`;
  `BugStatusSchema` + `needs_triage`, `rejected`; `BugSchema` + `source`, `releaseId`, triase.
- `POST /v1/workspaces/:workspaceId/bugs` (ada): Developer diizinkan hanya dengan `source = dev_finding`
  (status dipaksa `needs_triage`, Requirement/assignee opsional, severity = perkiraan). Owner/Admin/QA tetap
  seperti sekarang dan boleh mengirim `source`, `releaseId`.
- `POST /v1/workspaces/:workspaceId/bugs/:bugId/triage` (baru): `{ outcome: 'accept', severity,
assigneeId, requirementId? } | { outcome: 'duplicate', duplicateOfBugId, note? } | { outcome:
'not_a_bug', note }`. QA/Owner/Admin.
- `GET /v1/workspaces/:workspaceId/bugs/:bugId/triage-options` (baru, 2026-12-11): `{ requirements:
[{ id, code, title }] }` — Requirement yang tertaut ke Feature bug atau Subtask-nya (himpunan yang
  sama dengan yang diterima `POST …/triage`), hanya untuk bug `needs_triage` (409 bila bukan). QA/Owner/
  Admin; Developer/PO 403. Panel triase memakai ini, bukan `GET …/tasks/:taskId/requirements`, sehingga
  QA yang tidak memegang Subtask di Feature tetap bisa menerima bug tanpa mendapat akses baca Task
  (`AUTH-013`).
- `GET /v1/workspaces/:workspaceId/bugs` (ada): query tambah `source`, `status=needs_triage`, `severity`;
  `GET /v1/me/bugs` (baru, BI-P3) untuk daftar lintas Workspace yang dibaca pemanggil (`AUTH-013`).
- Gate readiness `unverified_bugs`: bug `rejected` tidak dihitung; `needs_triage` tetap dihitung.

## Boundary notes

Terdampak: modul `bugs`, `releaseDecisions` (gate), `workQueue` (antrean tidak memuat `needs_triage`),
web `/bugs` + form di halaman Subtask. Tidak terdampak: alur resolusi/retest/verifikasi, otorisasi baca
(`AUTH-013`). Dipakai oleh USER-TICKETS (`source = user_ticket`) dan BUG-REPORTS.
