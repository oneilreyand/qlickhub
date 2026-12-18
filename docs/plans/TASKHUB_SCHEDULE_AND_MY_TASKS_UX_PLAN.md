# TASKHUB-SCHEDULE-AND-MY-TASKS-UX — Rencana Penyelarasan Kartu Jadwal dan Tugas Saya

**Status:** Disetujui — Owner menyetujui rekomendasi D1–D5 dan meminta J + T dikerjakan sekali jalan (chat 2026-12-18: "ok buatkan plan", "bisa kita buat sekali jalan?"); dikerjakan sebagai satu Quick Card [TASKHUB-SCHEDULE-MY-TASKS-ALIGN](quick/TASKHUB-SCHEDULE-MY-TASKS-ALIGN.md).
**Disusun:** Claude, 2026-12-18 (Asia/Jakarta)
**Baseline audit:** `main` @ `aca90791`
**Jalur SDLC:** dua phase **Cepat** (Quick Card per phase, frontend saja, Tier 1). Usulan field baru di API antrean (D4) dicatat terpisah karena menyentuh kontrak.
**Policies terkait:** `UI-001`–`UI-005`, `AUTH-013`, `SDLC-001`, `SDLC-002`, `TEST-001`, `DOC-003`, `AI-020`; [ADR-035](../adr/ADR-035-SIMPLIFIED-SHELL-AND-FEATURE-DETAIL-PAGE.md).
**Desain:** kanvas "Task Hub — Jadwal ringkasan kartu" (https://claude.ai/artifact/4cuksdhiE1qx1BqJA2Q7u6) dan "Tugas Saya — ringkasan kartu" (https://claude.ai/artifact/AM3TeiJMiFNjr1NbTJ1Z98). Ekspor WebP masuk repo hanya setelah desain disetujui (keputusan Owner: design workflow ringan).

## 1. Hasil audit — Task Hub · Jadwal · Ringkasan Kartu

Sumber: `apps/web/src/components/ui/organisms/taskHub/TaskHubSchedule.tsx` (150 baris), screenshot Owner 2026-12-18 21:25, kontrak `packages/contracts/src/task.ts`, `apps/api/src/modules/tasks/internal/taskScheduleHealth.ts`.

| #   | Temuan                                                                                                                                                                                                                                                           | Bukti                                                                                                                             | Status   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| J1  | Satu aksi punya tiga jalan: seluruh kartu adalah `<button>`, ditambah panah `ChevronRight` dan blok "Lihat konteks Feature" yang ikut di dalam tombol yang sama.                                                                                                 | `TaskHubSchedule.tsx:106–142`                                                                                                     | Terbukti |
| J2  | Kartu hanya menampilkan judul, "Mulai/Tenggat", progress bar, dan "N subtask · M selesai". Data yang sudah dikirim API tetapi tidak ditampilkan: `featureStage`, `status`, `priority`, `folderId`, `assigneeId` (PIC), `scheduleHealth`, `subtaskSummary.areas`. | `TaskSchemaBase` (`task.ts:176–200`); daftar Task Hub memakai `includeSubtaskSummary: true` (`TaskHubDashboardTemplate.tsx:198`). | Terbukti |
| J3  | Tanggal tanpa makna: pengguna tidak tahu apakah Feature aman atau terlambat, padahal backend sudah menghitung `scheduleHealth` (label "Tersisa N hari", "Jatuh Tempo Besok", "Terlambat N hari", "Tanpa Tenggat", "Selesai").                                    | `taskScheduleHealth.ts`; `taskQuery.ts:74`                                                                                        | Terbukti |
| J4  | Satu kartu selebar konten (±3 Feature per layar desktop); progress bar 12 px dan tombol 48 px mengambil ruang tanpa menambah informasi.                                                                                                                          | screenshot; kelas `h-3`, `py-3`                                                                                                   | Terbukti |
| J5  | Tidak ada urutan yang bisa dipilih; urutan mengikuti daftar Task Hub.                                                                                                                                                                                            | `visibleTasks` hanya `filter` (`TaskHubDashboardTemplate.tsx:388`)                                                                | Terbukti |
| J6  | `TaskHubSchedule` belum menerima `membersByUserId`, jadi PIC belum bisa ditampilkan; Task Hub sudah punya peta itu untuk List dan Kanban.                                                                                                                        | `TaskHubDashboardTemplate.tsx:422, 551, 568, 579`                                                                                 | Terbukti |

## 2. Hasil audit — Tugas Saya

Sumber: `pages/MyTasksPage.tsx`, `organisms/MyTasksDashboard.tsx`, `organisms/myTasks/{RoleAwareWorkQueuePanel,WorkQueueRow,WorkQueueContextRail,WorkQueueToolbar}.tsx`, `lib/utils/workQueueRoute.ts`, kontrak `packages/contracts/src/workQueue.ts`.

### 2a. Isi yang tampil berulang

| Informasi                                   | Kartu                                      | Panel kanan (Pratinjau / Ringkasan Fokus) | Tempat lain                      |
| ------------------------------------------- | ------------------------------------------ | ----------------------------------------- | -------------------------------- |
| Pesan terakhir + pengirim                   | ya, dengan Balas                           | "Pesan Terbaru", tanpa Balas              | —                                |
| Alasan item                                 | ya                                         | ya                                        | —                                |
| Tindakan berikutnya                         | dua kali: label tombol dan "Berikutnya: …" | "Tindakan" + tombol                       | —                                |
| Prioritas, tenggat, status                  | ya                                         | ya                                        | —                                |
| Riwayat serah-terima                        | tombol "Riwayat"                           | "Riwayat Serah-Terima"                    | —                                |
| Jumlah siap ditindak / terlambat / tersedia | —                                          | "Ringkasan Fokus"                         | angka di header                  |
| Filter jenis pekerjaan                      | chip filter cepat                          | "Distribusi Grup"                         | dropdown "Semua jenis pekerjaan" |

Kesimpulan: Pratinjau tidak berisi informasi unik dan hanya tampil di layar ≥1280 px (`hidden xl:block`).

### 2b. Alur

| #   | Temuan                                                                                                                                                                                                        | Bukti                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| T1  | Lima cabang buka item dengan perilaku berbeda; cabang umum mampir ke `/my-tasks?taskId=&nextAction=`, memuat task, lalu mengalihkan (`replace`) — dua navigasi dan satu panggilan API tambahan.               | `MyTasksPage.tsx` `handleOpenQueueItem`, `handleOpenTaskById`; `buildWorkQueueRoute` |
| T2  | `nextAction`/`focusTarget` dihitung lalu dibuang setelah pengalihan; `focusTarget` dan `clearWorkQueueRouteContext` hanya dipakai test.                                                                       | `workQueueRoute.ts`                                                                  |
| T3  | Filter (cari, jenis, prioritas, tenggat) hanya state lokal; `returnTo` selalu `/my-tasks`, sehingga filter hilang setelah membuka detail.                                                                     | `RoleAwareWorkQueuePanel.tsx:63–66`; `MyTasksPage.tsx`                               |
| T4  | Item PO `add_requirement`/`complete_requirement`/`schedule_feature`/`review_timeline` membuka halaman Feature tanpa `?tahap=`; hanya Brief (`prd`) dan keputusan rilis yang diarahkan.                        | `MyTasksPage.tsx`; `workQueueService.ts:309–373`                                     |
| T5  | Persetujuan QA menebak subtask QA di browser (`listSubtasks` lalu memilih), padahal aturan repo meminta keputusan dari backend.                                                                               | `MyTasksPage.tsx` cabang `qa_sign_off`                                               |
| T6  | Kode tidak terpakai: `selectedTaskId` untuk sorot baris tidak pernah diisi. **Koreksi saat build:** fetch `myTasksOnly` ternyata dipakai Command Palette (`AppLayout.tsx` `loadedTasks`), jadi dipertahankan. | `RoleAwareWorkQueuePanel.tsx:187`; `AppLayout.tsx:40,147`                            |
| T7  | Item antrean tidak membawa nama Feature atau area; kartu tidak bisa menampilkannya tanpa field baru.                                                                                                          | `WorkQueueItemSchema` (`workQueue.ts:81–99`)                                         |

## 3. Phase dan Quick Card

| Phase                                           | Isi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Jalur                                | Perkiraan         | Prasyarat |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------- | --------- |
| **J** `TASKHUB-SCHEDULE-CARDS`                  | Ganti kartu Ringkasan Kartu sesuai desain: grid `auto-fill minmax(320px,1fr)`; seluruh kartu satu `<a>`/tombol tanpa panah dan tanpa blok "Lihat konteks Feature"; isi tahap + folder + prioritas, judul, rentang tanggal + chip `scheduleHealth.label` apa adanya, kemajuan + rincian `subtaskSummary.areas` (area kosong disembunyikan), PIC (dari `membersByUserId`, "Belum ada PIC" bila kosong) + status. Pilihan urutan: tenggat terdekat (default), paling berisiko (urutan `delayed` → `at_risk` → `on_track` → `unscheduled` → `completed`), tanggal mulai; urutan disimpan di URL. Warna bar mengikuti `scheduleHealth.status`. Unit test untuk tiap keadaan dan urutan. | Cepat, Tier 1                        | 2 file + test     | D3, D5    |
| **T** `MY-TASKS-FLOW-ALIGN`                     | (1) Satu fungsi tujuan `getQueueItemTarget(item)`: bug → `/work/bugs/:id`, subtask → `/work/subtasks/:id`, Feature → `/work/features/:id?tahap=…` sesuai `nextAction` (T1, T4); tautan lama `?taskId=`/`?bugId=` tetap dialihkan. (2) Filter disimpan di URL dan dibawa `returnTo` (T3). (3) Hapus panel kanan (Pratinjau + Ringkasan Fokus), baris "Berikutnya: …", dan dropdown jenis pekerjaan; chip filter jadi satu-satunya filter jenis (§2a). (4) Hapus `selectedTaskId` yang tidak terpakai (T6; fetch `myTasksOnly` dipertahankan karena dipakai Command Palette). Test unit + spec E2E Tugas Saya diperbarui.                                                            | Cepat, Tier 1                        | ±6 file + test    | D1        |
| **T-API** (opsional) `WORK-QUEUE-TARGET-FIELDS` | Field baru di item antrean: nama Feature, area subtask, dan ID subtask tujuan untuk Persetujuan QA (T5, T7). Menyentuh `@qlick/contracts` dan `workQueueService`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Standar ringan, Tier 1/2 sesuai path | kontrak + BE + FE | D4        |

Urutan yang disarankan: J dan T boleh paralel (file tidak bersinggungan). T-API hanya bila D4 = (a). Tidak menyentuh `TaskDetailDrawer`, sehingga tidak bentrok dengan rencana pensiun drawer (`TASK_DETAIL_DRAWER_RETIREMENT_PLAN`, diajukan terpisah).

## 4. Keputusan yang diperlukan

| ID  | Pertanyaan                                                                   | Opsi                                                                                    | Rekomendasi                                                                          |
| --- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| D1  | Cakupan Tugas Saya                                                           | (a) alur saja (T1, T3, T4, T6); (b) alur + hapus pengulangan isi (§2a)                  | **(b)** — pengulangan isi adalah keluhan Owner, biayanya kecil.                      |
| D2  | Detail pekerjaan di dalam Tugas Saya (panel/master–detail)                   | (a) tidak sekarang; (b) master–detail memakai ulang halaman subtask                     | **(a)** — sesuai arahan Owner "tidak usah di-enhance"; catat sebagai backlog.        |
| D3  | Label kesehatan jadwal                                                       | (a) pakai `scheduleHealth.label` dari backend apa adanya; (b) ubah kata-kata di backend | **(a)** — tanpa perubahan API; desain sudah disamakan dengan label backend.          |
| D4  | Nama Feature/area di kartu Tugas Saya dan tujuan Persetujuan QA dari backend | (a) kerjakan T-API sesudah T; (b) backlog                                               | **(b)** — T sudah menyelesaikan sebagian besar keluhan; nilai ulang setelah dipakai. |
| D5  | PIC di kartu Jadwal                                                          | (a) PIC Feature (`assigneeId`); (b) avatar semua pelaksana subtask                      | **(a)** — data sudah ada; (b) butuh data tambahan per Feature.                       |

## 5. Dampak dan Change Impact Map

- **Data/interface:** J dan T tidak mengubah API, `@qlick/contracts`, atau migrasi. T-API mengubah kontrak antrean (bila dipilih).
- **Authorization:** tidak berubah; isi kartu berasal dari endpoint yang sudah ditegakkan backend (`AUTH-013`).
- **Migrasi:** tidak ada.
- **Change Impact Map:** J = `organisms/taskHub/TaskHubSchedule.tsx`, `templates/TaskHubDashboardTemplate.tsx` (meneruskan `membersByUserId` dan urutan), `lib/utils/taskHubQueryState.ts` (parameter urutan) + test. T = `pages/MyTasksPage.tsx`, `organisms/MyTasksDashboard.tsx`, `organisms/myTasks/{RoleAwareWorkQueuePanel,WorkQueueRow,WorkQueueToolbar}.tsx`, hapus `WorkQueueContextRail.tsx`, `lib/utils/workQueueRoute.ts` + test dan spec E2E Tugas Saya; `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` bila menyebut panel kanan Tugas Saya.
- **Risiko:** spec E2E yang mencari "Pratinjau" atau "Lihat konteks Feature" perlu disesuaikan dengan alasan tercatat (bukan dihapus untuk hijau).

## 6. Acceptance criteria → bukti

| AC                                                                                                                                                                                                                | Phase | Bukti                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------ |
| AC-J1: Kartu Jadwal menampilkan tahap, folder, prioritas, judul, rentang tanggal, `scheduleHealth.label`, kemajuan + area, PIC, status; satu elemen klik membuka `/work/features/:id` dengan `returnTo` Task Hub. | J     | E2 Vitest `TaskHubSchedule.test.tsx`; E4 Preview desktop/tablet/HP                                                       |
| AC-J2: Lima keadaan `scheduleHealth` tampil dengan warna bar dan label backend; Feature tanpa subtask dan tanpa tanggal tidak error.                                                                              | J     | E2 Vitest                                                                                                                |
| AC-J3: Urutan tenggat terdekat / paling berisiko / tanggal mulai bekerja dan bertahan di URL.                                                                                                                     | J     | E2 Vitest                                                                                                                |
| AC-T1: Semua jenis item membuka tujuan akhir langsung (tanpa mampir `/my-tasks?taskId=`); item PO membuka tahap yang tepat.                                                                                       | T     | E2 Vitest `MyTasksPage.test.tsx`; E3 spec E2E Tugas Saya                                                                 |
| AC-T2: Filter Tugas Saya utuh setelah kembali dari halaman detail.                                                                                                                                                | T     | E2 Vitest; E4 Preview                                                                                                    |
| AC-T3: Tidak ada informasi yang tampil dua kali (§2a); panel kanan tidak ada; satu filter jenis pekerjaan.                                                                                                        | T     | E2 Vitest; `grep` tanpa `WorkQueueContextRail`                                                                           |
| AC-T4: Tautan lama `?taskId=`/`?bugId=` tetap dialihkan.                                                                                                                                                          | T     | E2 Vitest                                                                                                                |
| AC-5: Tidak ada regresi Task Hub, Tugas Saya, halaman kerja.                                                                                                                                                      | J, T  | Seluruh suite Vitest web, `typecheck`, `lint`, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check`, build web |

## 7. WRA rencana

Dinilai dengan rubrik delapan dimensi `docs/4_AGENT_DEV_GUIDELINES.md` §2A.B (versi awal rencana ini menghitung per file; dikoreksi saat build).

- J + T sekali jalan: **3/16** — requirement 1, lapisan 0, data 0, authorization 0, kontrak 0, ketersinggungan 2 (lintas fitur), validasi 0, eksternal 0. Ready.
- T-API: **6/16** (perkiraan) — requirement 1, lapisan 1 (API + frontend), data 0, authorization 0, kontrak 1 (kompatibel), ketersinggungan 1, validasi 2 (PostgreSQL integration), eksternal 0. Hanya bila D4 = (a); butuh Change Impact Map dan review terpisah.

## 8. Langkah berikutnya

1. Selesai: D1–D5 disetujui sesuai rekomendasi; J + T dikerjakan sekali jalan di Quick Card [TASKHUB-SCHEDULE-MY-TASKS-ALIGN](quick/TASKHUB-SCHEDULE-MY-TASKS-ALIGN.md), satu PR Tier 1 yang menunggu Owner untuk merge.
2. Sesudah merge: verifikasi E4 di Preview/Production (HP, tablet, desktop; Light/Dark) dan ekspor WebP desain final ke repo pada gate yang disetujui.
3. Backlog: T-API (D4) dan detail pekerjaan di dalam Tugas Saya (D2).
