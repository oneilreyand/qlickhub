# ROLE-WORKLOAD — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-005, FLOW-011, FLOW-013

## Data and relations

Tanpa tabel, kolom, atau migrasi baru. Yang dibaca: `tasks`, `workspace_holidays`, `user_time_off`, kapasitas orang,
dan kesiapan Developer untuk Subtask QA (`developerReadinessFor`, ADR-041). P2 menambah `bugs`,
`bug_resolution_events`, `bug_retest_attempts`, `test_results`, `test_runs`, dan `task_activity`.

## API and executable contract

Endpoint tidak bertambah. Sumber bentuk: `packages/contracts/src/leaderPipeline.ts` dan `myWorkReport.ts`.

- `GET /v1/leader/pipeline` dan `GET /v1/leader/workload`: `percent` memakai aturan
  [ADR-056](../../adr/ADR-056-ROLE-WORKLOAD.md); `waitingForDeveloperCount` baru.
- `GET /v1/leader/workload`: `subtasks[]` juga memuat Subtask lewat tenggat yang belum selesai, ditandai
  `isOverdue`.
- P2, `GET /v1/leader/workload`: per anggota `role`, `status` (`level`, `message`, `reasons`), `workspaces` (persen
  minggu ini per Workspace), `fixes`, `checks`, `repeatChecks`, `queue` (baris di balik `fixes` dan `checks`), dan
  `otherWorkspaceQueueCount`; per tim `thisWeek` dan `groups`. Subtask yang dikembalikan QA ada di `queue`, tidak lagi
  di `subtasks`.
- P2, `GET /v1/leader/pipeline`: `teamLoad.members[].status`, dengan label yang sama. Untuk minggu lalu dan minggu depan
  label hanya dari persen.
- P2, `GET /v1/me/work-report`: `load.returnedTaskIds`, Subtask yang dikembalikan QA dan tidak dihitung.
- `GET /v1/me/work-report`: `load.today` (batas antara rencana dan sisa kerjaan) dan
  `load.waitingForDeveloperTaskIds` baru.
- `GET /v1/leader/team-report` (`nextWeek`) dan `GET /v1/leader/timeline` memakai aturan yang sama tanpa field baru.
- Tool MCP yang membaca data ini (`get_leader_pipeline`, `get_leader_workload`, `get_my_work_report`) mengembalikan
  kontrak yang sama; pendaftaran tool tidak berubah.

## Isi antrean dan label (P2)

| Isi                  | Sumber                                                                                                             | Umur dihitung sejak                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Bug                  | Sama dengan Tugas Saya Developer: ditugaskan, status open, in_progress, reopened                                   | Bug dicatat                        |
| Subtask dikembalikan | Sama dengan Tugas Saya: `changes_requested`, bukan Subtask QA; juga milik PO, Owner, atau Admin yang memegangnya   | Dikembalikan (`task_activity`)     |
| Review               | Sama dengan "Giliran kamu" di Laporan Saya: Subtask Developer `in_review` di Feature tempat ia memegang Subtask QA | Terakhir dikirim (`task_activity`) |
| Retest               | Sama dengan Tugas Saya QA (`listBugs({ queue: 'retest' })`)                                                        | Perbaikan bug terakhir             |
| Uji ulang            | Retest dan review putaran kedua dan seterusnya yang ia kerjakan minggu ini; angka saja, tidak memengaruhi label    | —                                  |

- Umur = hari kerja di kalender Workspace-nya. Umur yang tidak tercatat ditulis apa adanya dan tidak memicu label
  (`DATA-005`).
- Review di Feature yang dipegang beberapa QA muncul di setiap QA itu, dengan keterangan dibagi berapa orang.
- Urutan label: Perlu dibantu (di atas 100%, atau menunggu lebih dari 2 hari kerja), Cuti (semua sisa hari kerjanya
  cuti), Penuh (di atas batas aman), Aman.
- Batas (80%, 60%, 2 hari kerja) ada di `LEADER_LOAD_SAFE_LIMIT` dan `LEADER_QUEUE_LIMIT_WORKING_DAYS`.

## Boundary notes

- Satu aturan di `modules/myWork/loadRules.ts`; tidak ada hitungan beban lain di API atau web.
- Data tim dimuat sekali untuk seluruh rentang, lalu setiap minggu dihitung di memori.
- Minggu berjalan ditentukan kalender Workspace pertama (alfabetis) yang dipimpin.
- Tidak terdampak: Tugas Saya, status task, gate QA, gate rilis, izin, kapasitas dan effort yang tersimpan.
