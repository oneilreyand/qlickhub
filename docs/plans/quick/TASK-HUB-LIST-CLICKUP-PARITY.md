# QUICK — TASK-HUB-LIST-CLICKUP-PARITY Paritas visual Daftar Task Hub dengan mockup ClickUp

**Status:** Selesai
**WRA:** 3/16 — satu layer frontend (1), penataan ulang header/toolbar/kartu grup pada `TaskHubHeader`, `TaskHubControlsBar`, `TaskCollection`, dan `TaskHubDashboardTemplate` (1), validasi unit/theme/docs/SDLC/build (1); tanpa perubahan API, shared contract, data/migrasi, authorization, atau release gate (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Setelah PR #242, tampilan **Daftar** Task Hub di aplikasi masih belum menyerupai mockup ClickUp — subtask tersembunyi secara default (`expandedFeatureIds = new Set()`), seluruh grup masih menyatu dalam 1 tabel datar, area atas bertumpuk hingga 5 baris, kolom tabel memuat informasi berlebih (ID, deskripsi, tanggal ISO 2 baris, multi-badge area bertumpuk), dan belum ada tautan `+ Tambah subtask baru...` di akhir pohon subtask.
- Bukti: Inspeksi `TaskCollection.tsx`, `TaskHubControlsBar.tsx`, `TaskHubHeader.tsx`, dan `TaskHubDashboardTemplate.tsx` pada baseline `1c584701` dibanding `mockup_task_hub_clickup_list_1797561587416.jpg`.
- Penyebab: PR #242 baru menambahkan elemen tambahan (kolom PIC, progress bar, filter prioritas, quick-add) di atas struktur tabel datar lama, belum menata ulang struktur kartu per grup, kepadatan kolom 1-baris, dan default auto-expand subtask.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubHeader.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubControlsBar.tsx`
  - `apps/web/src/components/ui/organisms/TaskCollection.tsx`
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/__tests__/TaskHubHeader.test.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/__tests__/TaskHubControlsBar.test.tsx`
  - `apps/web/src/components/ui/organisms/__tests__/TaskCollection.test.tsx`
  - `docs/plans/quick/TASK-HUB-LIST-CLICKUP-PARITY.md`
- Isi:
  - Memoles statistik `TaskHubHeader` menjadi pill bulat tipis sejajar judul `Task Hub` dengan CTA `+ Buat Feature`.
  - Memadatkan `TaskHubControlsBar` menjadi 1 kartu toolbar ringkas berisi underline tabs (`Daftar | Kanban | Jadwal`), indikator folder aktif (`<h2>` tetap dipertahankan untuk E2E `C10`), toggle `Semua Feature | Melibatkan Saya`, `Group by`, `Prioritas`, `Status` (dipertahankan untuk E2E `C08`), `Rentang`, `Cari`, dan tombol `Tutup Semua / Buka Semua`.
  - Memisahkan wrapper `<Card>` di `TaskHubDashboardTemplate` agar mode `table` menampilkan **kartu putih terpisah per grup status** di atas kanvas `#FBFCF7`.
  - Merombak `TaskCollection` menjadi 7 kolom 1-baris (`NAMA FEATURE & SUBTASK`, `TAHAP`, `PIC`, `PRIORITAS`, `JADWAL` format ringkas `12–26 Feb`, `SUBTASK` `3/5 (60%)` dengan rincian area pada tooltip, `KESIAPAN RILIS` 1 badge ringkas untuk Feature dan 1 pill status untuk Subtask), auto-expand Feature pertama yang memiliki subtask, tombol `Tutup/Buka Semua` mengontrol grup + subtask, avatar PIC stone lembut agar aksen lime fokus, konektor pohon `├─`/`└─` ke badge `BE`/`FE`/`QA`, baris italic `+ Tambah subtask baru...` (khusus planner, mengarah ke `/work/features/:id?tahap=task`), dan baris quick-add Feature di bawah kartu grup terakhir.
- Bukan scope: Inline edit mutasi di sel tabel, inline create subtask via modal baru di Daftar, perubahan Kanban/Jadwal, API backend, `@qlick/contracts`, migrasi database, atau authorization/RBAC.

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `AUTH-002`, `FLOW-002`, `SDLC-001`, `SDLC-002`, `AI-007`, `AI-009`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                           | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------- |
| AC-1: Header menampilkan pill stats inline & 1 kartu toolbar kompak memuat tab, folder scope (`<h2>`), `Group by`, `Prioritas`, `Status`, `Rentang`, `Cari`, dan `Tutup Semua`.              | E2                              | `TaskHubHeader.test.tsx`, `TaskHubControlsBar.test.tsx` |
| AC-2: Tiap grup status dirender sebagai kartu putih terpisah dengan 7 kolom 1-baris dan tanggal ringkas Indonesia (`12–26 Feb`).                                                             | E2                              | `TaskCollection.test.tsx`                               |
| AC-3: Feature pertama yang memiliki subtask otomatis terbuka saat render awal menampilkan pohon `BE`/`FE`/`QA`, 1 pill status subtask, dan tautan `+ Tambah subtask baru...` khusus planner. | E2                              | `TaskCollection.test.tsx`                               |
| AC-4: Pemeriksaan kualitas lulus: Vitest terdampak, `eslint`, typecheck web, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check -- --base origin/main`, dan build web.            | E2                              | Output perintah + exit code di bagian Hasil             |

## Approval Window

- Task / baseline: `TASK-HUB-LIST-CLICKUP-PARITY` @ `1c584701`
- Path yang diizinkan: seluruh path di bagian Perubahan
- Urutan aksi: buat branch dari `origin/main` → buat Quick Card → edit 4 komponen & test → jalankan seluruh verifikasi → commit → push branch → buka PR → aktifkan auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila membutuhkan perubahan API, `@qlick/contracts`, migrasi database, authorization, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok jalankan" atas rencana `TASK-HUB-LIST-CLICKUP-PARITY` (default expand Feature pertama yang memiliki subtask).

## Hasil

- Vitest `apps/web` (7 file: `TaskCollection.test.tsx` 9, `TaskHubControlsBar.test.tsx` 6, `TaskHubHeader.test.tsx` 3, `TaskHubViews.test.tsx` 8, `FeatureSpecCreateModal.test.tsx` 4, `WorkHubPage.test.tsx` 6, `taskHubQueryState.test.ts` 10) — exit 0 — 46 lulus, 0 gagal, 0 skip.
- ESLint pada seluruh file terdampak — exit 0 — 0 error, 0 warning.
- `npm --prefix apps/web run typecheck` — exit 0.
- `npm run theme:check` — exit 0.
- `npm run docs:check` — exit 0 (12/12 unit test docs + governance lulus).
- `npm run docs:completeness` — exit 0 (68 gap baseline lama, 0 gap baru).
- `npm --prefix apps/web run build` — exit 0 (`built in 3.51s`; peringatan bundle `index` > 500 kB lama tetap ada).
- Alasan penyesuaian ekspektasi test (`TaskCollection.test.tsx`): header kolom diseragamkan ke `Kesiapan Rilis` mengikuti mockup ClickUp, Feature pertama yang punya subtask kini otomatis terbuka saat render awal (tes tetap memverifikasi tutup dan buka ulang tanpa memicu `onSelect`), dan input quick-add Feature kini dirender pada mobile maupun kartu grup terakhir desktop sehingga di-assert dengan `within(desktopRegion)`.
- Quality review (`AI-010`): Reuse atom `Avatar` (`xs` + tint stone lembut via `twMerge`), `ProgressBar`, `TaskStatusBadge`, `FeaturePlanningStageBadge`, `ReleaseReadinessSignal`, `DeliveryTraceSignal`, `Select`, `Button`, dan `Card`; menghapus baris ganda di atas tabel serta baris ID/deskripsi; mempertahankan locator E2E `C08`/`C09`/`C10` (`Filter task berdasarkan status`, `Filter Feature yang melibatkan saya`, heading `<h2>` nama folder); tanpa kode usang baru.
- PR dan tier: Tier 1 (`AI-020`, tidak menyentuh path `quality/tier2-paths.txt`).
- Gap: Verifikasi screenshot visual browser live (`E4`) pada viewport phone/tablet/desktop belum dijalankan pada sesi ini; warning chunk `index` > 500 kB di luar scope.
