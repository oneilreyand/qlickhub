# ROLE-WORKLOAD — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-005, FLOW-011, FLOW-013

## Data and relations

Tanpa tabel, kolom, atau migrasi baru. Yang dibaca: `tasks`, `workspace_holidays`, `user_time_off`, kapasitas orang,
dan kesiapan Developer untuk Subtask QA (`developerReadinessFor`, ADR-041).

## API and executable contract

Endpoint tidak bertambah. Sumber bentuk: `packages/contracts/src/leaderPipeline.ts` dan `myWorkReport.ts`.

- `GET /v1/leader/pipeline` dan `GET /v1/leader/workload`: `percent` memakai aturan
  [ADR-056](../../adr/ADR-056-ROLE-WORKLOAD.md); `waitingForDeveloperCount` baru.
- `GET /v1/leader/workload`: `subtasks[]` juga memuat Subtask lewat tenggat yang belum selesai, ditandai
  `isOverdue`.
- `GET /v1/me/work-report`: `load.today` (batas antara rencana dan sisa kerjaan) dan
  `load.waitingForDeveloperTaskIds` baru.
- `GET /v1/leader/team-report` (`nextWeek`) dan `GET /v1/leader/timeline` memakai aturan yang sama tanpa field baru.
- Tool MCP yang membaca data ini (`get_leader_pipeline`, `get_leader_workload`, `get_my_work_report`) mengembalikan
  kontrak yang sama; pendaftaran tool tidak berubah.

## Boundary notes

- Satu aturan di `modules/myWork/loadRules.ts`; tidak ada hitungan beban lain di API atau web.
- Data tim dimuat sekali untuk seluruh rentang, lalu setiap minggu dihitung di memori.
- Minggu berjalan ditentukan kalender Workspace pertama (alfabetis) yang dipimpin.
- Tidak terdampak: Tugas Saya, status task, gate QA, gate rilis, izin, kapasitas dan effort yang tersimpan.
