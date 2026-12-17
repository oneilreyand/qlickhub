# QUICK — ATOMIC-FE-SLICE-3 Migrasi Raw Controls ke Atom & Sinkronisasi Component Gallery

**Status:** Disetujui
**WRA:** 2/16 — satu lapisan frontend (0), beberapa konsumen/test komponen (2), tanpa perubahan API/kontrak/data/otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: organism berfrekuensi tinggi (`TaskDetailOverviewTab`, `QaSubtaskWorkView`, `TestCaseImportWizardModal`) masih memakai elemen `<input>`, `<textarea>`, dan `<button>` HTML mentah alih-alih Atom resmi (`Input`, `Textarea`, `Button`), dan `/components` (`ComponentGalleryPage`) belum menampilkan beberapa Molecule utama terbaru (`TaskStatusBadge`, `BugStatusBadge`, `FeatureStageStepper`).
- Bukti: hasil audit `git grep` di `apps/web/src/components/ui/organisms/` dan `apps/web/src/pages/ComponentGalleryPage.tsx`.
- Penyebab: penambahan fitur cepat membuat kontrol form/aksi ditulis inline sebelum menyelaraskan kembali ke Atom & Galeri Komponen.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/taskDetail/TaskDetailOverviewTab.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/TestCaseImportWizardModal.tsx`
  - `apps/web/src/pages/ComponentGalleryPage.tsx`
  - kartu ini (`docs/plans/quick/ATOMIC-FE-SLICE-3.md`)
- Isi:
  - Mengganti input judul/tanggal, deskripsi textarea, dan tombol aksi teks/link di `TaskDetailOverviewTab` dengan `Input`, `Textarea`, dan `Button`.
  - Mengganti tombol navigasi, aksi Test Case (`Aktifkan`, `Ubah`, `Hapus`, `Lulus`, `Gagal`, status hasil), dan tautan Requirement/Feature di `QaSubtaskWorkView` dengan `Button`.
  - Mengganti input URL Google Sheets serta tombol riwayat & unduh error CSV di `TestCaseImportWizardModal` dengan `Input` dan `Button`.
  - Menambahkan showcase `TaskStatusBadge`, `BugStatusBadge`, dan `FeatureStageStepper` di `ComponentGalleryPage`.
- Bukan scope: pemecahan God Organisms > 1.000 baris (Slice 4, dijadwalkan per komponen terpisah).

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `SDLC-002`, `AI-020`, `DOC-004`.

## Acceptance Criteria → bukti

| AC | Bukti (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1: Input/textarea/button target di `TaskDetailOverviewTab`, `QaSubtaskWorkView`, dan `TestCaseImportWizardModal` memakai Atom resmi dengan aksesibilitas & test terjaga. | E2 | `TaskDetailOverviewTab.test.tsx`, `TaskDetailDrawer.test.tsx`, `QaSubtaskWorkView.test.tsx`, `TestCaseImportWizardModal.test.tsx` |
| AC-2: `ComponentGalleryPage` menampilkan `TaskStatusBadge`, `BugStatusBadge`, dan `FeatureStageStepper` tanpa regresi aksesibilitas atau tema. | E2 | `ComponentGalleryPage.test.tsx` |
| AC-3: Build, typecheck, theme gate, dan docs gate lulus. | E2 | `npm --workspace @qlick/web run build`, `npm run theme:check`, `npm run docs:check` |

## Approval Window

- Task / baseline: ATOMIC-FE-SLICE-3 @ 73a6f173 (`origin/main`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → build → theme:check → docs:check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila ada kegagalan test/build yang memerlukan perubahan kontrak/API atau menyentuh path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok jalankan semua" atas rencana & rekomendasi Atomic Design frontend.

## Hasil

- `npm --workspace @qlick/web run test -- --run ...` (5 file: `TaskDetailOverviewTab.test.tsx`, `TaskDetailDrawer.test.tsx`, `QaSubtaskWorkView.test.tsx`, `TestCaseImportWizardModal.test.tsx`, `ComponentGalleryPage.test.tsx`) — exit 0 — **80/80 lulus** (0 gagal, 0 skip).
- `npm run theme:check` — exit 0 (`Theme coverage check passed.`).
- `npm run docs:check` — exit 0 (`12/12` pass).
- `npm --workspace @qlick/web run build` (`tsc && vite build`) — exit 0 (`built in 8.51s`).
- PR dan tier: **Tier 1** (tidak menyentuh `quality/tier2-paths.txt`).
