# QUICK — TASK-DETAIL-SUBTASK-CLICKUP Penyelarasan Detail Subtask (Dev & QA) bergaya ClickUp

**Status:** Selesai
**WRA:** 4/16 — Frontend UI (`apps/web`) dan unit/integration test Vitest saja; 0 perubahan `@qlick/contracts`, backend API, migrasi DB, atau authorization/RBAC (`SDLC-001`, `SDLC-002`).

## Problem

- Gejala: Tampilan Detail Subtask (`/work/subtasks/:subtaskId`) untuk Developer dan QA masih memakai tata letak lama: properti ditaruh di panel samping sempit tanpa toggle `Lipat properti kosong`, deskripsi panjang langsung memanjang tanpa `Perluas / Lipat deskripsi`, komentar & riwayat aktivitas belum menyatu di rail kanan bertab, serta lampiran dan relasi/hambatan masih tercecer di luar kerangka utama halaman subtask.
- Bukti: Inspeksi langsung `SubtaskWorkView.tsx`, `SubtaskWorkPage.tsx`, `QaSubtaskWorkView.tsx`, serta referensi ClickUp Subtask `#14zervyzuj6` dan mockup yang disetujui user (`mockup_detail_subtask_clickup_v1_1797581901717.jpg`).
- Penyebab: Halaman subtask Dev/QA dibangun sebelum penyelarasan pola ClickUp dua-panel (properties grid + spec lipat di kiri, Comment + Activity tabs di rail kanan) dan komponen bersama di `organisms/taskDetail/` belum diekstrak.

## Perubahan

- File/path:
  - `docs/plans/quick/TASK-DETAIL-SUBTASK-CLICKUP.md`
  - `apps/web/src/components/ui/organisms/taskDetail/ClickUpPropertiesGrid.tsx` (baru)
  - `apps/web/src/components/ui/organisms/taskDetail/ExpandableSpecSection.tsx` (baru)
  - `apps/web/src/components/ui/organisms/taskDetail/index.ts`
  - `apps/web/src/pages/SubtaskWorkPage.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx`
  - `apps/web/src/pages/QaSubtaskWorkSection.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/__tests__/SubtaskWorkView.test.tsx`
  - `apps/web/src/pages/__tests__/SubtaskWorkPage.test.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/__tests__/QaSubtaskWorkView.test.tsx`
  - `apps/web/src/pages/__tests__/QaSubtaskWorkPage.test.tsx`
- Bukan scope:
  - Perubahan `@qlick/contracts`, endpoint backend, migrasi PostgreSQL, atau RBAC/kebijakan otorisasi.
  - Perubahan Detail Feature utama (`FeatureDetailPage`, `TaskDetailOverviewTab`, `FeaturePropertiesBar`, `SubtaskList` — dikerjakan di Phase 2 terpisah).

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                                                                         | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- |
| AC-1 Header Subtask & hierarki induk tampil (`Subtask` pill, `Area` pill, copy `ID`, link `Subtask dari` ke Feature) untuk Dev & QA                                                                                                                                        | E2 + E3                         | Vitest `SubtaskWorkView.test.tsx`, `QaSubtaskWorkView.test.tsx`, `SubtaskWorkPage.test.tsx` |
| AC-2 `ClickUpPropertiesGrid` 2 kolom (`Status`, `PIC`, `Jadwal`, `Prioritas`, `Area`, `Requirement`, `Effort`, `Hambatan`) dengan toggle `Lipat properti kosong` & `ExpandableSpecSection` bekerja dengan tema Terang/Gelap                                                | E2 + E3                         | Vitest + `npm run theme:check`                                                              |
| AC-3 `SubtaskWorkPage` + `SubtaskWorkView` mengintegrasikan tab rail kanan `Komentar` & `Aktivitas` (`taskService.listTaskActivity`), panel lipat `Lampiran` (`TaskAttachmentsPanel`) & `Relasi & Hambatan` sambil menjaga cek mandiri AC & alur QA Sign-off/Test Run utuh | E2 + E3                         | Vitest `SubtaskWorkPage.test.tsx` & `QaSubtaskWorkPage.test.tsx`                            |
| AC-4 Seluruh test terdampak, lint, typecheck, theme check, docs check, SDLC gate, dan production web build lolos                                                                                                                                                           | E1 + E2                         | `vitest`, `eslint`, `typecheck`, `theme:check`, `docs:check`, `sdlc:check`, `build`         |

## Approval Window

- Task / baseline: `TASK-DETAIL-SUBTASK-CLICKUP` @ `0b617bb1` (`origin/main`)
- Path yang diizinkan: `docs/plans/quick/TASK-DETAIL-SUBTASK-CLICKUP.md`, `apps/web/src/components/ui/organisms/taskDetail/**`, `apps/web/src/components/ui/organisms/myTasks/**`, `apps/web/src/pages/SubtaskWorkPage.tsx`, `apps/web/src/pages/QaSubtaskWorkSection.tsx`, `apps/web/src/pages/__tests__/SubtaskWorkPage.test.tsx`, `apps/web/src/pages/__tests__/QaSubtaskWorkPage.test.tsx`
- Urutan aksi: edit → test → verify → commit → PR → auto-merge (Tier 1)
- Masa berlaku dan stop condition: Berlaku hingga PR Phase 1 dibuka & di-enable auto-merge; berhenti jika muncul perubahan backend/kontrak, error Gate, atau konflik test yang mengubah kebijakan produk.

**Disetujui:** Owner (user chat message `"ok"`), 2026-12-18

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `(cd apps/web && npx vitest run src/components/ui/organisms/myTasks/__tests__/SubtaskWorkView.test.tsx src/pages/__tests__/SubtaskWorkPage.test.tsx src/components/ui/organisms/myTasks/__tests__/QaSubtaskWorkView.test.tsx src/pages/__tests__/QaSubtaskWorkPage.test.tsx src/components/ui/organisms/taskDetail/__tests__/TaskAttachmentsPanel.test.tsx)` — exit `0` — 5 test files, 63 passed, 0 failed, 0 skipped
  - `npx --prefix apps/web eslint ...` (12 file berubah/baru) — exit `0` — 0 errors, 0 warnings
  - `npm --prefix apps/web run typecheck` — exit `0` — passed
  - `npm run theme:check` — exit `0` — passed
  - `npm run docs:check` — exit `0` — 12/12 checks passed
  - `npm run docs:completeness` — exit `0` — 0 gap baru (`68 sudah di baseline`)
  - `npm --prefix apps/web run build` — exit `0` — 1897 modules transformed (`built in 3.52s`)
- Quality review (`AI-010`):
  - Reuse: Memakai `TaskDetailPageFrame`, `TaskAttachmentsPanel`, `TaskDetailActivityTab`, `SubtaskCommentBox`, `Avatar`, `Badge`, `Button`, `FormattedText`, dan mengekstrak `ClickUpPropertiesGrid`, `ExpandableSpecSection`, `SubtaskHeaderBar` + `TASK_PRIORITY_*` / `TASK_EFFORT_LABELS` di `featureDisplay.ts` agar siap dipakai Phase 2 Feature Detail.
  - Duplikasi/overlap: Tidak ada duplikasi mapping prioritas/effort atau blok properti antara Dev dan QA subtask views.
  - Kode usang: Tidak ada file atau ekspor yatim yang tersisa.
  - Tes & dokumentasi: AC-1 s.d. AC-3 tercover tes Vitest (Dev + QA); Quick Card terisi lengkap dan lolos `docs:check`.
- PR dan tier: Tier 1 (semua path di `apps/web/src/**` & `docs/plans/quick/**`; 0 path `quality/tier2-paths.txt`), PR dibuka di GitHub dengan auto-merge.
- Gap: E4 verifikasi visual live browser terhadap dev server belum dijalankan pada sesi ini; dicover oleh E2/E3 Vitest + production Vite build.
