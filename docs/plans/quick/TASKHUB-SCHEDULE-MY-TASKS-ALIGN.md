# QUICK — TASKHUB-SCHEDULE-MY-TASKS-ALIGN Kartu Jadwal Task Hub dan alur Tugas Saya tanpa pengulangan

**Status:** Selesai
**WRA:** 3/16 (rubrik `docs/4_AGENT_DEV_GUIDELINES.md` §2A.B) — Kejelasan requirement 1 (desain dan D1–D5 disetujui; asumsi kecil pada urutan risiko), Lapisan terdampak 0 (frontend saja), Data/migrasi 0, Authorization 0, Shared contract 0, Ketersinggungan 2 (lintas fitur: Task Hub dan Tugas Saya), Validasi 0 (unit/static; E2E berjalan di CI), Ketergantungan eksternal 0. Status: Ready.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

Rencana dan hasil audit lengkap: [TASKHUB_SCHEDULE_AND_MY_TASKS_UX_PLAN](../TASKHUB_SCHEDULE_AND_MY_TASKS_UX_PLAN.md) (phase J + T, keputusan D1–D5 sesuai rekomendasi).

## Problem

- Gejala (Jadwal → Ringkasan Kartu): satu kartu selebar layar dengan tiga cara membuka hal yang sama (kartu, panah, tombol "Lihat konteks Feature"); hanya judul, tanggal, dan progress; tidak terlihat tahap, status, PIC, prioritas, folder, atau apakah jadwal aman.
- Gejala (Tugas Saya): panel Pratinjau dan Ringkasan Fokus mengulang isi kartu dan angka header; tindakan berikutnya tampil dua kali di kartu; filter jenis pekerjaan ada di tiga tempat; kartu membuka halaman lewat `/my-tasks?taskId=` (dua navigasi + satu API); filter hilang setelah kembali dari detail; item Planner tidak dibuka di tahap yang tepat.
- Bukti: audit kode `main` @ `aca90791` dan screenshot Owner 2026-12-18 (rincian J1–J6, §2a, T1–T7 di rencana).
- Penyebab: kartu Jadwal dibuat sebelum `scheduleHealth`, `featureStage`, dan `subtaskSummary.areas` tersedia; Tugas Saya menumpuk panel ClickUp di atas kartu yang sudah lengkap.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/taskHub/ScheduleFeatureCard.tsx` (baru) + `__tests__/ScheduleFeatureCard.test.tsx` (baru)
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubSchedule.tsx` + `__tests__/TaskHubViews.test.tsx`
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/lib/utils/scheduleSort.ts` (baru), `apps/web/src/lib/utils/taskHubQueryState.ts` + test
  - `apps/web/src/pages/MyTasksPage.tsx` + `pages/__tests__/MyTasksPage.test.tsx` (baru)
  - `apps/web/src/components/ui/organisms/MyTasksDashboard.tsx` + test
  - `apps/web/src/components/ui/organisms/myTasks/{RoleAwareWorkQueuePanel,WorkQueueRow,WorkQueueToolbar}.tsx` + test panel; `WorkQueueContextRail.tsx` dihapus
  - `apps/web/src/lib/utils/workQueueRoute.ts` + test, `apps/web/src/lib/utils/workQueueFilters.ts`
  - `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` (baris `RoleAwareWorkQueuePanel`), `docs/plans/TASKHUB_SCHEDULE_AND_MY_TASKS_UX_PLAN.md`, `docs/plans/quick/TASKHUB-SCHEDULE-MY-TASKS-ALIGN.md`
- Isi (J — Jadwal):
  - Kartu baru `ScheduleFeatureCard` dalam grid `auto-fill minmax(300px,1fr)`: tahap (`FeaturePlanningStageBadge`), folder, prioritas, judul, rentang tanggal + `scheduleHealth.label` dari backend apa adanya, kemajuan dengan warna bar sesuai `scheduleHealth.status`, rincian `subtaskSummary.areas` (area kosong disembunyikan), PIC dari `membersByUserId` ("Belum ada PIC" bila kosong), dan status (`TaskStatusBadge`). Seluruh kartu satu tombol; panah dan blok "Lihat konteks Feature" dihapus.
  - Urutan Ringkasan Kartu: tenggat terdekat (default), paling berisiko (`delayed` → `at_risk` → `on_track` → `unscheduled` → `completed`), tanggal mulai. Mode Jadwal (`jadwal=kartu`) dan urutan (`urut=`) disimpan di URL Task Hub, jadi kembali dari halaman Feature mendarat di tampilan yang sama.
- Isi (T — Tugas Saya):
  - `getQueueItemTarget` menggantikan `buildWorkQueueRoute`: Bug → `/work/bugs/:id`, subtask → `/work/subtasks/:id`, Feature → `/work/features/:id` dengan `?tahap=prd` (Requirement, Brief), `?tahap=task` (jadwal, timeline), atau `?fokus=rilis`. Persetujuan QA tetap mencari subtask QA milik pengguna (tujuan dari backend masuk backlog, D4).
  - Filter (cari, jenis, prioritas, tenggat) disimpan di URL (`q`, `jenis`, `prioritas`, `tenggat`); `returnTo` setiap navigasi membawa URL itu. Tautan lama `?taskId=`/`?bugId=` tetap dialihkan dan juga membawa filter.
  - Dihapus: panel kanan (`WorkQueueContextRail`: Pratinjau + Ringkasan Fokus), tombol Pratinjau, baris "Berikutnya: …" (label tombol utama sudah sama), dropdown jenis pekerjaan (chip tetap), sorot baris `selectedTaskId` yang tidak pernah diisi, `focusTarget`/`clearWorkQueueRouteContext` yang hanya dipakai test.
  - Dipertahankan: fetch `myTasksOnly` karena dipakai Command Palette (koreksi audit T6).
- Bukan scope: API/kontrak (nama Feature/area di kartu antrean, tujuan Persetujuan QA — D4 backlog), detail pekerjaan di dalam Tugas Saya (D2), `TaskDetailDrawer`, RBAC, migrasi.

Policy: `UI-001`, `UI-002`, `UI-004`, `UI-005`, `AUTH-013`, `SDLC-002`, `TEST-001`, `DOC-003`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                    | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| AC-J1: Kartu Jadwal menampilkan tahap, folder, prioritas, judul, tanggal, `scheduleHealth.label`, kemajuan + area, PIC, status; satu tombol membuka Feature.          | E2                              | `ScheduleFeatureCard.test.tsx`, `TaskHubViews.test.tsx`                                                                    |
| AC-J2: Keadaan `delayed`/`at_risk`/`completed`/`unscheduled` tampil dengan label backend dan warna bar; Feature tanpa tanggal, subtask, folder, atau PIC tidak error. | E2                              | `ScheduleFeatureCard.test.tsx`                                                                                             |
| AC-J3: Urutan tenggat/risiko/mulai bekerja; mode dan urutan bertahan di URL.                                                                                          | E2                              | `ScheduleFeatureCard.test.tsx` (urutan), `taskHubQueryState.test.ts`                                                       |
| AC-T1: Kartu antrean membuka tujuan akhir langsung; item Planner di tahap yang tepat.                                                                                 | E2                              | `workQueueRoute.test.ts`, `MyTasksPage.test.tsx`                                                                           |
| AC-T2: Filter Tugas Saya tersimpan di URL dan dibawa `returnTo`.                                                                                                      | E2                              | `MyTasksPage.test.tsx`, `RoleAwareWorkQueuePanel.test.tsx`                                                                 |
| AC-T3: Tidak ada panel kanan, Pratinjau, "Berikutnya: …", atau dropdown jenis pekerjaan.                                                                              | E2                              | `RoleAwareWorkQueuePanel.test.tsx`, `MyTasksDashboard.test.tsx`                                                            |
| AC-T4: Tautan lama `?taskId=` tetap dialihkan dengan filter.                                                                                                          | E2                              | `MyTasksPage.test.tsx`                                                                                                     |
| AC-5: Tidak ada regresi; lint, typecheck, tema, docs, SDLC, build lulus.                                                                                              | E2                              | seluruh suite Vitest web, `eslint`, `typecheck`, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check`, build web |

## Approval Window

- Task / baseline: `TASKHUB-SCHEDULE-MY-TASKS-ALIGN` @ `aca90791`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1). PR menunggu Owner untuk merge.
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, `@qlick/contracts`, migrasi, path Tier 2, atau `TaskDetailDrawer`.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok buatkan plan sama hasil audit", lalu "bisa kita buat sekali jalan?" atas rencana J + T dengan rekomendasi D1–D5.

## Hasil

- `npx vitest run` (`apps/web`, seluruh suite) — exit 0 — 188 file, 1126 passed, 0 failed, 0 skipped.
- Test baru bermakna: `MyTasksPage.test.tsx` dijalankan terhadap `MyTasksPage.tsx` + `workQueueRoute.ts` @ `aca90791` — 4 failed; setelah perubahan 4/4 passed. `ScheduleFeatureCard.test.tsx` 6/6, `taskHubQueryState.test.ts` 11/11, `workQueueRoute.test.ts`, `RoleAwareWorkQueuePanel.test.tsx`, `MyTasksDashboard.test.tsx`, `TaskHubViews.test.tsx` lulus.
- Ekspektasi test yang diganti (bukan dihapus untuk hijau): "Berikutnya: Lanjutkan Subtask" → label tombol utama; dropdown jenis pekerjaan → tidak ada; Context Rail/Pratinjau → tidak ada; "Mulai:/Tenggat:" → tombol kartu baru; `buildWorkQueueRoute`/`focusTarget`/`clearWorkQueueRouteContext` → `getQueueItemTarget`/`stripWorkQueueLegacyParams`. Semua sesuai keputusan D1 di rencana.
- `eslint` pada 17 file TS/TSX yang berubah — exit 0, 0 error, 0 warning; `npm run lint` — exit 0 (15 warning lama di file lain, tidak bertambah).
- `npm --prefix apps/web run typecheck`, `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness` (0 gap baru), `npm run sdlc:check -- --base origin/main` ("runtime change authorized by docs/plans/quick/TASKHUB-SCHEDULE-MY-TASKS-ALIGN.md") — exit 0.
- `npm --prefix apps/web run build` — exit 0 — 1898 modul.
- Lingkungan: salinan bersih `origin/main` @ `aca90791` + perubahan ini, Node 22, `npm ci` (Linux).
- Quality review (§2A.H): reuse `FeaturePlanningStageBadge`, `TaskStatusBadge`, `Badge`, `Avatar`, `Select`, `formatDateRange`, `getFolderPath`, `getAreaLabel`, `usePatchSearchParams`; duplikasi dihapus (panel kanan, label tindakan ganda, filter jenis ganda); kode usang dihapus (`WorkQueueContextRail.tsx`, `buildWorkQueueRoute`, `focusTarget`, `clearWorkQueueRouteContext`, `selectedTaskId` di panel/dashboard); fetch `myTasksOnly` dipertahankan karena dipakai Command Palette; spec E2E yang memakai label kartu (`Ambil: …`, `… Tindakan berikutnya: …`, region grup dan "Mulai dari sini") tetap kompatibel.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`); merge menunggu Owner.
- Gap: E2E Playwright dan verifikasi browser E4 (HP/tablet/desktop, Light/Dark) belum dijalankan di sesi ini; E2E berjalan di CI PR.
