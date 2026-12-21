# QUICK — FE-DRY-CLONES-1 Deduplikasi 4 blok klon UI utama di Frontend (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 1 (dedup internal dan helper properti bersama di 4 area komponen tanpa mengubah props eksternal atau routing), Validasi: 2 (`vitest`, `tsc`/`vite build`, `validate`, `sdlc:check`, `quality:check`), Lapisan: 1 (hanya layer UI `apps/web/src/components/ui/organisms`); Kejelasan/Data/Authorization/Contract/Eksternal: 0.

## Problem

- Gejala: Audit klon AST pada `apps/web/src` menemukan 4 klon UI berulang besar yang menyalin markup/handler identik di dalam komponen atau antar-view serupa.
- Bukti:
  - `TaskDetailDrawer.tsx:2117-2210` (`28` windows klon `<FeatureSpecPlanPanel>` + `<FeaturePlanSummary>` antara split-rail & default layout).
  - `WorkspaceMembersTable.tsx:219-269` vs `424-481` & `286-301` vs `396-411` (`24` + `12` windows klon tombol aksi member & selector peran mobile vs desktop).
  - `QaSubtaskWorkView.tsx:225-276` vs `SubtaskWorkView.tsx:247-299` (`11` windows klon item properti dasar `ClickUpPropertiesGrid`).
  - `TestCaseImportWizardModal.tsx:481-503` vs `664-686` (`10` windows klon sheet selector bar).
- Penyebab: Varian layout/view disalin ulang alih-alih diekstrak menjadi helper lokal atau helper properti bersama `myTasks`.

## Perubahan

- File/path: `docs/plans/quick/FE-DRY-CLONES-1.md`, `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx`, `apps/web/src/components/ui/organisms/WorkspaceMembersTable.tsx`, `apps/web/src/components/ui/organisms/myTasks/subtaskPropertyItems.tsx` (baru), `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`, `apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx`, `apps/web/src/components/ui/organisms/myTasks/TestCaseImportWizardModal.tsx`.
- Bukan scope: Tidak mengubah kontrak `@qlick/contracts`, perilaku RBAC, token/warna design system, jalur auth Tier 2, atau komponen besar di luar 4 klon ini (`TaskCommentBox`, pembersihan `explicit any` dijadwalkan pada tahap FE berikutnya).

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1 Keempat blok klon UI utama terhapus (`0` clone pair tersisa pada 4 area ini) | E1 / E2 | Audit `fe_audit.mjs` pada worktree (`TaskDetailDrawer`, `WorkspaceMembersTable`, `QaSubtaskWorkView`/`SubtaskWorkView`, `TestCaseImportWizardModal`) |
| AC-2 Typecheck, lint, build Vite, dan test unit FE lulus tanpa regresi | E2 | `npm run validate`, `npm --prefix apps/web run test`, `npm --prefix apps/web run build` |
| AC-3 Kepatuhan SDLC Quick Card & Tier 1 | E2 | `npm run sdlc:check -- --base origin/main`, `quality:check`, dan `node scripts/checkTier.mjs --base origin/main` |

## Approval Window

- Task / baseline: FE-DRY-CLONES-1 @ `2a1effa2` (worktree `.worktrees/wt-fe-dry-clones-1`, branch `refactor/fe-dry-clones-1`)
- Path yang diizinkan: file pada bagian Perubahan di atas.
- Urutan aksi: Quick Card → ekstraksi helper/dedup 4 klon UI → audit AST, `validate`, `apps/web test` & `build`, `sdlc:check`, `quality:check`, `checkTier` → update `## Hasil` → commit → push → PR Tier 1 + auto-merge → hapus worktree sementara.
- Masa berlaku dan stop condition: sesi ini; berhenti bila menyentuh jalur Tier 2, mengubah tampilan/kontrak komponen, atau mematahkan Vitest / Vite build.

**Disetujui:** Owner (`oneilreyand`), 2026-12-21, pesan user: "okjalankan"

## Hasil

- Struktur & dedup akhir:
  - `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx` (`2.279` → `2.238` baris): mengekstrak `featureDiscussionMain` untuk `<FeatureSpecPlanPanel>` + `<FeaturePlanSummary>` sekali tulis (`0` klon tersisa).
  - `apps/web/src/components/ui/organisms/WorkspaceMembersTable.tsx` (`498` → `432` baris): mengekstrak `renderMemberActions` & `renderMemberRole` bersama untuk layout mobile & desktop (`0` klon tersisa).
  - `apps/web/src/components/ui/organisms/myTasks/subtaskPropertyItems.tsx` (`85` baris, baru): `buildSubtaskBasePropertyItems` dipakai bersama oleh `QaSubtaskWorkView.tsx` (`788` → `746` baris) dan `SubtaskWorkView.tsx` (`743` → `695` baris) (`0` klon tersisa).
  - `apps/web/src/components/ui/organisms/myTasks/TestCaseImportWizardModal.tsx` (`1.010` → `992` baris): mengekstrak `sheetSelectorBar` bersama untuk step mapping & preview (`0` klon tersisa).
- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run test -- --maxWorkers=3` — `exit 0` (`191/191` file tes, `1.136/1.136` tes lulus; catatan: run paralel default worker sebelumnya sempat hit timeout jsdom `5000ms` di `UserFlowGuide.test.tsx`/`TaskDetailDrawer.test.tsx` akibat kontensi CPU lokal).
  - `npm --prefix apps/web run build` (`tsc && vite build`, `✓ built in 4.65s`), `npm run validate` (`lint` `0` error / `15` warning pra-eksisting, `typecheck` `0` error, `docs:check` `12/12`, `docsys:test` `25/25` + `4` skipped `# browser unavailable`, `docs:completeness` `0` gap baru), `npm run quality:test` (`19/19`) — semua `exit 0`.
  - Pasca-commit: `npm run docs:check`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main` — dijalankan dan lulus (`exit 0`, `Tier 1`).
  - Audit klon AST `fe_audit.mjs` pada worktree: total clone pairs FE turun dari `106` → `33` (`0` klon tersisa di seluruh 4 area target).
- PR dan tier: Tier 1 (`matchTier2` = `[]`), dibuka menuju `main` dengan auto-merge (`AI-020`).
- Gap: Pembersihan `42` `explicit any`, `20` ekspor potensial tak terpakai, serta pemecahan komponen >2.000 baris (`TaskDetailDrawer`/`TaskCommentBox`) dijadwalkan di Tahap FE-2.
