# QUICK — ATOMIC-FE-CLEANUP-S4 Pembersihan Dead Code UI, `twMerge` Atom, dan Migrasi Sisa Kontrol Mentah

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (0), lintas konsumen komponen UI (2), tanpa perubahan API/kontrak/data/otorisasi (0).
**Applicable Policy IDs:** UI-001, UI-002, UI-003, UI-004, SDLC-002, AI-020, DOC-006

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  1. Terdapat 4 komponen UI yatim dengan nol pemakaian produksi (`FolderLocationSelect.tsx`, `TaskHubDatePresetBar.tsx`, `TaskHubMetrics.tsx`, `TaskCreateQaDocModal.tsx`) serta duplikasi helper `flattenFolders`.
  2. Atom `Input`, `Textarea`, `Checkbox`, `IconButton`, `Card`, dan `Badge` belum memakai `twMerge` sehingga kelas override konsumen berisiko bentrok.
  3. Sisa `<input>`, `<textarea>`, dua modal manual di `RichTextEditor.tsx`, tiga spinner manual (`App.tsx`, `ProtectedRoute.tsx`, `AssignmentConflictBanner.tsx`), dan tombol ikon/aksi di `FeatureReferencesPanel.tsx` & `RoleOnboardingModal.tsx` belum memakai Atom/Molecule resmi.
- Bukti: Audit grep dan analisis impor `apps/web/src` pada baseline `67f106d1`.
- Penyebab: Sisa migrasi bertahap setelah Slice 1–3B dan redesign Task Hub (`TASK-HUB-CLICKUP-REDESIGN` / `SINGLE-FEATURE-ENTRY`).

## Perubahan

- File/path:
  - Hapus dead code & perbarui barrel export: `FolderLocationSelect.tsx`, `TaskHubDatePresetBar.tsx` (+ test), `TaskHubMetrics.tsx` (+ test), `TaskCreateQaDocModal.tsx`, `apps/web/src/features/tasks/index.ts`, `apps/web/src/components/ui/organisms/taskDetail/index.ts`.
  - Satukan helper `flattenFolders` ke `apps/web/src/lib/utils/featureDisplay.ts` dan pakai ulang di `FeaturePropertiesBar.tsx` & `TaskDetailDrawer.tsx`.
  - Tambahkan `twMerge` pada `apps/web/src/components/ui/atoms/{Badge,Card,Checkbox,IconButton,Input,Textarea}.tsx` (plus `label?: React.ReactNode` di `Checkbox.tsx` dan `decorative?: boolean` di `LoadingSpinner.tsx`).
  - Migrasi kontrol/modal/spinner ke Atom & Molecule resmi di `CommandPaletteModal.tsx`, `DateRangePicker.tsx`, `RichTextEditor.tsx`, `AssignmentConflictBanner.tsx`, `InviteMemberModal.tsx`, `FeaturePropertiesBar.tsx`, `FeatureReferencesPanel.tsx`, `FeatureSpecAiAssistant.tsx`, `FeatureSpecPlanPanel.tsx`, `SubtaskWorkView.tsx`, `TestCaseRunView.tsx`, `WorkQueueRow.tsx`, `InteractiveGuideSimulator.tsx`, `RoleOnboardingModal.tsx`, `ComponentGalleryPage.tsx`, `App.tsx`, `ProtectedRoute.tsx`.
  - Quick Card ini: `docs/plans/quick/ATOMIC-FE-CLEANUP-S4.md`.
- Bukan scope: `TaskReportDashboard.tsx` (dirujuk ADR-024 §4), `TaskAttachmentsPanel.tsx` (tercatat di `FEATURE-REFERENCES-MEDIA`), serta pemecahan organism >1.000 baris dan token hex minor.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                        | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1: 4 komponen dead code & test yatim terhapus, `flattenFolders` tunggal, atom form/card memakai `twMerge`                                                                              | E1, E2                          | `git status -s`, inspeksi `featureDisplay.ts` & `atoms/*.tsx`                                                                                                        |
| AC-2: Nol `<textarea>` non-core dan nol `<input>` teks/tanggal/search/checkbox non-file/radio/readonly-markdown; modal `RichTextEditor` & spinner target memakai `Modal`/`LoadingSpinner` | E1, E2                          | `grep -rn "<textarea\|<input"` di `apps/web/src`; `RichTextEditor.test.tsx`, `SubtaskAccordionItem.test.tsx`, `SubtaskWorkView.test.tsx`, `TestCaseRunView.test.tsx` |
| AC-3: Typecheck, full Vitest `apps/web`, lint, theme check, docs check, dan build produksi lulus                                                                                          | E2                              | Perintah pada bagian Hasil di bawah (Node `v24.15.0`)                                                                                                                |

## Approval Window

- Task / baseline: `ATOMIC-FE-CLEANUP-S4` @ `67f106d1` (`origin/main`)
- Path yang diizinkan: file pada bagian Perubahan dan `docs/plans/quick/ATOMIC-FE-CLEANUP-S4.md`
- Urutan aksi: edit → test & checks → commit → PR → auto-merge (Tier 1)
- Masa berlaku dan stop condition: selesai untuk PR Slice 4 cleanup; berhenti bila ada check CI atau test yang gagal.

**Disetujui:** Owner (user), 2026-12-18 ("ok jalankan" atas Opsi A dan Approval Window)

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run test` (Node `v24.15.0`) — exit 0 — 184 files, 1095 passed, 0 failed, 0 skipped
  - `npm --prefix apps/web run typecheck` — exit 0 — pass
  - `npm --prefix apps/web run build` — exit 0 — 1892 modules transformed, built cleanly
  - `npm run lint` — exit 0 — 0 errors, 15 pre-existing warnings
  - `npm run theme:check` — exit 0 — `Theme coverage check passed.`
  - `npm run docs:check` — exit 0 — 12/12 tests passed, `Documentation governance passed.`
  - `npm run docs:completeness` — exit 0 — `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`)
- Gap: Tidak ada
