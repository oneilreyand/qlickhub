# ROLE-REPORTS — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-001, DATA-005, FLOW-013

## Data and relations

Tanpa tabel, kolom, atau migrasi baru. Yang dibaca:

- `task_activity` — perpindahan terakhir ke `in_review` (kirim ke QA) dan `changes_requested`. Kerjaan
  tanpa catatan itu tidak direka (`DATA-005`).
- `tasks`, `task_blockers`, `task_comments` dan sebutannya, `bugs`, `bug_resolution_events`,
  `qa_test_cycles`, hasil uji dan evidence, `qa_sign_offs`, `release_decisions`, `releases`.

## API and executable contract

`GET /v1/me/work-report` (sudah ada) — sumber bentuk: `packages/contracts/src/myWorkReport.ts`.

- `items[]`: `role`, `submittedDate`, `waitingOn`; kategori ketujuh `waiting_on_others`; alasan baru.
- `roleSections[]`: satu bagian per jenis kerjaan (`developer`, `qa`, `planner`) berisi kartu, tindakan,
  yang ditunggu, yang selesai, serta progres uji (QA) atau progres Feature dan siap rilis (Planner).
- `load.holidayDates`: hari libur di semua Workspace orang itu.
- CSV: kolom "Dikirim ke QA" di antara Tenggat dan Selesai.
- `GET /v1/workspaces` (P2a): `hasOpenSubtasks` milik pemanggil per Workspace, dipakai menu Owner/Admin.
  Tool MCP `list_my_workspaces` tidak berubah.
- `GET /v1/leader/team-report` (P2b): `subtasksDone` per kelompok dan `waitingReview`; `GET /v1/leader/flow`:
  `onTime` per kelompok; `GET /v1/leader/pipeline`: alasan baru `subtask_waiting`. Rincian di
  [LEADER-PIPELINE-HUB](../LEADER-PIPELINE-HUB/contracts.md).
- Tool MCP `get_my_work_report` mengembalikan kontrak yang sama tanpa perubahan pendaftaran tool.

## Boundary notes

- Lingkup Planner melebar dari "Feature yang ia laporkan" menjadi semua Feature di Workspace tempat ia
  Owner/Admin/PO, tanpa wadah "Perbaikan production", supaya kartu, tabel, dan CSV cocok.
- Keputusan Planner memakai bucket Tugas Saya (`plannerBuckets`), jadi kedua halaman selalu sama.
- Penahan sign-off menghitung ulang gate QA dengan query kumpulan tanpa kunci; gate yang memutuskan tetap
  `evaluateQaCompletionGate`, dan test menjaga keduanya sama.
- Leader Hub (P2b) memakai `classifyPunctuality` yang sama lewat `modules/leader/onTime.ts`.
- Tidak terdampak: Tugas Saya, gate QA, gate rilis, izin.
