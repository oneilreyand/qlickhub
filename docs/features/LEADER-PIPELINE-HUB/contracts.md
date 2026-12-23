# LEADER-PIPELINE-HUB — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-005

## Data and relations

Tidak ada tabel baru. Membaca `tasks`, `task_activities`, `task_blockers`, requirement/AC, baseline
kesiapan, `qa_sign_offs`, `release_decisions`, `bugs`, kalender/kapasitas. Pemetaan tahap ditetapkan di P1
dan ditulis di dokumen ini sebelum UI dibuat; tahap tanpa data ditampilkan "belum dilacak" (`DATA-005`).

## API and executable contract

Contract: `packages/contracts/src/leaderPipeline.ts` (file terpisah dari `leader.ts` agar tidak bentrok
dengan pekerjaan LEADER-SDLC-HUB). Endpoint P1: `GET /v1/leader/pipeline` dengan query opsional
`workspaceIds=<uuid,uuid>`; P4: `POST /v1/workspaces/:workspaceId/tasks/:taskId/blockers/:blockerId/ping`.
View-model UI di `organisms/leaderHub/types.ts` dipetakan dari contract.

### Beban tim (P3)

`GET /v1/leader/pipeline` mengembalikan `teamLoad` (`LeaderTeamLoadSchema`): `weekFrom`/`weekTo`, `areas`
(persen gabungan per spesialisasi), `members` (persen per anggota dari semua Workspace aktifnya,
kapasitas mingguan, jumlah Subtask tanpa effort, dan jumlah Subtask QA yang menunggu Developer). Aturan
hitungnya sejak ROLE-WORKLOAD P1: [ADR-056](../../adr/ADR-056-ROLE-WORKLOAD.md); sejak P2 setiap anggota juga membawa `status` (label dan alasannya). Hanya angka; judul kerjaan dari Workspace lain tidak dikirim.

### Beban kerja per minggu (P8)

`GET /v1/leader/workload?weeks=4|8&workspaceIds=` (`LeaderWorkloadQuerySchema` → `LeaderWorkloadSchema`):
`weeks` (minggu berjalan lalu ke depan), `areas` (minggu pertama, aturan sama dengan Ikhtisar), `members[]`
dengan `weeks[]` (`percent`, `onLeave` bila semua hari kerja yang tersisa cuti, `unmeasuredCount`,
`waitingForDeveloperCount`), `subtasks[]` untuk "Lihat kerjaan" (terjadwal di rentang ditambah yang lewat
tenggat dan belum selesai; hanya Workspace yang dipimpin) dan `otherWorkspaceSubtaskCount` (dihitung, tanpa judul),
serta `unmeasuredSubtaskCount` (Subtask berbeda tanpa effort di rentang). Label, antrean, dan rincian per Workspace: [ROLE-WORKLOAD](../ROLE-WORKLOAD/contracts.md). Nilai `weeks` lain → 400.

### Papan hambatan (P9)

`GET /v1/leader/blockers?workspaceIds=` (`LeaderBlockerBoardSchema`): `open[]` = daftar `openBlockers` ringkasan
Ikhtisar (Workspace dan cooldown Ping sama) ditambah `featureTitle` dan `overThreeDays` (> 72 jam); `stats`
(`open`, `openWorkspaceCount`, `overThreeDays`, `averageOpenAgeDays`, `resolvedLast30Days`,
`averageResolutionDays`, satu desimal, `null` bila tidak ada data); `pattern30Days` = jumlah hambatan yang dibuka
30 hari terakhir per kategori, terbanyak dulu, tanpa data orang.

### Alur & Kualitas (P10)

`GET /v1/leader/quality-board?workspaceIds=&timeframe=week|month|quarter|all` (`LeaderQualityBoardSchema`), periode
sama dengan `/v1/leader/flow`. Bug = dilaporkan (`bugs.created_at`) di dalam periode, di Workspace yang dipimpin.
`defectEscape` = bug production / semua bug; `reopen` = bug yang dibuka ulang setelah diperbaiki (status
`reopened` atau retest `reopened`) / bug yang pernah diperbaiki (`resolved_at` terisi, status
resolved/verified/reopened, atau pernah di-retest); `firstPass` = Subtask selesai di periode yang tidak pernah
masuk `changes_requested` / Subtask selesai yang punya riwayat status, plus `withoutHistory` (tidak ditebak).
Persen satu desimal, `null` bila penyebut 0. `bugsByWeek` = setiap minggu (Senin) di periode termasuk minggu
kosong, paling banyak 13 minggu terakhir. `features[]` = Feature yang punya bug di periode: bug staging,
production, reopen, `status` (`active`/`released`/`done`/`canceled`), `currentStage` dari Ikhtisar bila aktif,
`releasedAt` dari keputusan rilis approved yang tidak dibatalkan. Tidak ada data per orang. `GET /v1/leader/quality`
(P6, per developer) tidak lagi dipakai tab ini; sejak P11 juga tidak dipakai Laporan tim (lihat di bawah).

### Laporan tim (P11)

`GET /v1/leader/team-report?workspaceIds=&period=weekly|monthly&date=YYYY-MM-DD` (`LeaderTeamReportSchema`).
Periode = minggu Senin–Minggu atau bulan kalender yang memuat `date` (default hari ini), di zona waktu Workspace
pertama (alfabetis) yang dipimpin, aturan yang sama dengan tab Beban kerja. Periode yang belum berjalan → 400.
`period` memuat `from`, `to`, `isCurrent`, `previousDate` dan `nextDate` (`null` untuk periode berjalan) untuk
navigasi. "Akhir periode" = 00.00 hari setelah `to`, atau sekarang untuk periode berjalan.

- `released[]`: keputusan rilis approved yang tidak dibatalkan, diputuskan di periode (satu baris per Feature),
  dengan `productionBugsSinceRelease` = bug production yang dilaporkan setelah rilis sampai akhir periode.
- `subtasksDone`: Subtask selesai di periode; tepat waktu mengikuti [ADR-055](../../adr/ADR-055-ROLE-REPORTS.md)
  (Developer dari kirim terakhir ke QA, QA dari tanggal selesai), tanpa tenggat tidak dinilai. `developer` dan `qa` =
  angka per kelompok; `lateAfterDeveloper` = QA telat karena Developer siap setelah tenggat; `submittedDateUnknown` =
  Developer tanpa catatan kirim, dinilai dari tanggal selesai. `/v1/leader/flow` memakai fungsi yang sama.
- `waitingReview`: Subtask Developer yang menunggu review QA di akhir periode, per Feature, dengan umur tertua dalam
  hari kerja (`null` bila tanggal kirim tidak tercatat). Periode lalu dibaca dari riwayat status.
- `blockedFeatures[]`: hambatan yang masih terbuka di akhir periode, per Feature, dengan PIC, umur dan
  `overThreeDays` (> 72 jam); `currentStage` dari Ikhtisar hanya untuk periode berjalan.
- `blockersResolved`: hambatan yang selesai di periode dan rata-rata hari terbukanya.
- `atRiskFeatures[]`: hanya periode berjalan — Feature berisiko/terhambat di Ikhtisar tanpa hambatan terbuka,
  dengan alasan pertama.
- `openCriticalHighBugs[]`: bug kritis/tinggi yang terbuka di akhir periode (dibuat sebelumnya dan berstatus
  open/in_progress/reopened, atau baru diselesaikan setelahnya), kritis dulu.
- `nextWeek`: beban per area (aturan ADR-056, sama dengan Ikhtisar) untuk minggu setelah periode, dan anggota yang
  cuti sepanjang minggu itu.

Kalimat empat bagian ("Yang berjalan baik", "Yang terhambat", "Kapasitas minggu depan", "Perlu keputusan") disusun
di web dari fakta ini (`teamReportText.ts`) dan bisa diedit sebelum disalin atau dicetak; tidak ada teks yang
disimpan di server. `GET /v1/leader/digest` dan `GET /v1/leader/quality` tidak lagi dipakai UI; keduanya masih ada di
API dan menjadi kandidat dihapus di PR terpisah.

### Detail Feature (P12)

`GET /v1/leader/features/:featureId` (`LeaderFeatureDetailSchema`): `feature` (judul, Workspace, pembuat Feature
dan perannya di Workspace, `targetDate` = jatuh tempo Feature, `health`, `currentStage`, `currentStageSince`,
`stages`), `reasons[]`, `openBlockers[]` (cooldown Ping sama) dan `subtasks[]` (`deliveryArea`, assignee,
`effort`, jadwal, `status`, `note`). Kesehatan, tahap, alasan dan hambatan diambil dari baris Feature itu di
ringkasan Ikhtisar, jadi selalu sama. `note` per Subtask, satu nilai menurut urutan: `done` → `blocked` (ada
hambatan terbuka) → `unscheduled` (tanpa tanggal mulai/jatuh tempo) → `late` (jatuh tempo sebelum hari ini) →
`none`. `currentStageSince` = hari ini dikurangi umur tahap aktif/tertahan; tahap sebelumnya tidak punya tanggal
tersimpan, jadi tidak diisi. Feature di Workspace yang tidak dipimpin, id Subtask, id tidak valid, atau Feature
yang tidak aktif di Ikhtisar → 404 tanpa judul (AUTH-011); bukan Leader → 403.

Kalimat alasan "N hari di tahap X" kini memakai nama tahap (`LEADER_PIPELINE_STAGE_LABELS`, mis. "QA"), bukan
kode (`qa`).

### Ping PIC (P4)

`POST /v1/workspaces/:workspaceId/tasks/:taskId/blockers/:blockerId/ping`, hanya Owner/Admin Workspace itu.
Tanpa body; respons `{ data: { blockerId, pingedAt, nextPingAvailableAt } }` (`TaskBlockerPingResultSchema`
di `blocker.ts`). Setiap ping mencatat aktivitas `subtask.blocker_pinged` / `task.blocker_pinged`
(`metadata_json.blockerId`) dan satu notifikasi `blocker` ke PIC lewat outbox. Batas
`BLOCKER_PING_COOLDOWN_MINUTES` = 60 per hambatan (bukan per leader), dihitung dari aktivitas terakhir;
lebih cepat → 429 dengan jam berikutnya. Hambatan tertutup → 409; leader yang juga PIC → 400; id tidak
dikenal → 404. Tanpa migrasi. `GET /v1/leader/pipeline` menambah `lastPingedAt` dan `nextPingAvailableAt`
(null bila boleh ping sekarang) pada setiap `openBlockers`.

### Pembaruan langsung (P5)

`GET /v1/leader/stream` (SSE, Owner/Admin minimal satu Workspace aktif; selain itu 403) berlangganan semua
Workspace yang dipimpin dalam satu koneksi. Event: `leader:ready` (`{ workspaceIds }`) lalu
`leader:pipeline_changed` (`{ workspaceId }` saja) setiap ada aktivitas task yang di-commit di Workspace itu
(status, penugasan, jadwal, hambatan, ping…), digabung per Workspace dalam 1,5 detik. Tidak ada data task di
stream; klien memuat ulang `GET /v1/leader/pipeline`. Kanal leader terpisah dari stream Workspace biasa,
sehingga anggota non-leader tidak menerimanya. Di klien: debounce 2 detik; bila stream putus atau tidak
tersedia, ringkasan dimuat ulang tiap 2 menit selama tab terlihat.

### Metrik alur dan timeframe kualitas (P6)

`GET /v1/leader/flow?workspaceIds=<uuid,uuid>&timeframe=week|month|quarter|all` (default `month` = 30 hari;
hanya Workspace yang dipimpin) → `LeaderFlowMetricsSchema`: `completed` (throughput Subtask yang selesai di
periode), `throughputByWeek`, `leadTime` (dibuat → selesai) dan `cycleTime` (perpindahan pertama ke
`in_progress` → selesai) berupa median + p85 dalam hari, `stages` (median hari per status dari histori
`task_activity.metadata_json.changes.status`), `onTime` (tanggal selesai di zona waktu Workspace ≤ `due_date`).
Subtask tanpa histori status dihitung di throughput dan lead time saja (`cycleTime.withoutStartEvent`), tidak
diperkirakan (`DATA-005`). `GET /v1/leader/quality` kini memakai `timeframe` (bug yang dilaporkan di periode;
default 30 hari; respons menambah `timeframe`) dan menerima `workspaceIds` berupa daftar dipisah koma; digest
mingguan/bulanan memakai 7/30 hari.

### Pemetaan tahap (P1)

| Tahap                   | Aktif bila                                                                                          | Umur dihitung dari                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Plan / PRD / Task       | Status Feature Spec `plan` / `prd` / `task`; Feature lama tanpa Spec: `plan` bila belum ada Subtask | Plan: Feature dibuat; PRD/Task: perubahan Spec terakhir |
| Task (lanjutan)         | Spec `applied` tetapi belum ada Subtask Development                                                 | perubahan Spec terakhir                                 |
| Dev                     | Ada Subtask Development `todo` / `in_progress` / `changes_requested`                                | Subtask terbuka paling awal dibuat                      |
| Review                  | Semua Subtask Development terbuka berstatus `in_review`                                             | perubahan terakhir Subtask `in_review`                  |
| QA                      | Semua Subtask Development selesai, belum ada QA sign-off disetujui yang tidak dibatalkan            | Subtask Development terakhir selesai                    |
| Rilis                   | Ada sign-off disetujui, belum ada keputusan rilis disetujui yang tidak dibatalkan                   | sign-off                                                |
| Verif. Prod, Monitoring | Belum dilacak (`untracked`), tidak pernah `done` (`DATA-005`); diisi di P7                          | —                                                       |

Feature yang termasuk: Feature (task induk) di Workspace yang dipimpin dan tidak diarsipkan, status
bukan `canceled`, dan bukan `done` kecuali punya keputusan rilis disetujui dalam 14 hari terakhir.
Ambang hari per tahap: `LEADER_STAGE_HELD_THRESHOLD_DAYS` di contract.

## Boundary notes

Terdampak: modul `leader`, `tasks` (ping), `realtime` (konsumsi), `LeaderHubPage`. Tidak terdampak:
tab Aktivitas periode (LEADER-SDLC-HUB), alur status task.

### Pemilihan Workspace

| Endpoint                    | Operasi                                                  | Definisi route                                                              |
| --------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `GET /v1/leader/workspaces` | Daftar Workspace yang tersedia bagi pengguna Leader Hub. | [leaderRoutes.ts](../../../apps/api/src/modules/leader/leaderRoutes.ts#L14) |
