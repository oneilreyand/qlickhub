# QUICK — FE-TYPE-HYGIENE Pembersihan 42 explicit any dan ekspor tidak terpakai di Frontend (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 1 (penggantian anotasi `any` menjadi tipe ketat/`unknown` dan penghapusan kata kunci `export` atau simbol mati terverifikasi), Validasi: 2 (`vitest --maxWorkers=3`, `tsc`/`vite build`, `validate`, `sdlc:check`, `quality:check`), Lapisan: 1 (hanya layer Frontend `apps/web/src`); Kejelasan/Data/Authorization/Contract/Eksternal: 0.

## Problem

- Gejala: Audit type-safety dan ekspor pada `apps/web/src` masih menemukan `42` kemunculan `explicit any` across `19` file produksi serta `20` kandidat ekspor simbol tanpa referensi eksternal.
- Bukti: Hasil scan AST `fe_audit.mjs` pada `origin/main` `4910d4e7` (`ActiveSessionsModal.tsx`, `DiscussionMediaRenderer.tsx`, `MermaidViewer.tsx`, `SubtaskAccordionItem.tsx`, `RequirementManager.tsx`, `apiClient.ts`, dll., serta utilitas/ekspor mati seperti `FEATURE_HEADER_TABS`, `getTopOverlay`, `calculateTaskOverallScheduleHealth`).
- Penyebab: Sisa pola `catch (err: any)`, cast DOM/event `as any`, generic default `any`, dan ekspor simbol internal yang tidak lagi direferensikan lintas file.

## Perubahan

- File/path:
  - `docs/plans/quick/FE-TYPE-HYGIENE.md`
  - `19` file produksi di `apps/web/src/**` yang mengandung `explicit any`: `ActiveSessionsModal.tsx`, `DiscussionMediaRenderer.tsx`, `MermaidViewer.tsx`, `PrdMetricChartViewer.tsx`, `RequirementFormModal.tsx`, `SubtaskRoleTimeline.tsx`, `EmptyWorkspaceOnboarding.tsx`, `QaTraceabilityMatrix.tsx`, `RequirementManager.tsx`, `SubtaskAccordionItem.tsx`, `UserProfileModal.tsx`, `OnboardingWorkspaceStep.tsx`, `TaskDetailActivityTab.tsx`, `TaskDetailSpecsTab.tsx`, `apiClient.ts`, `taskService.ts`, `ForgotPasswordPage.tsx`, `LoginPage.tsx`, `ResetPasswordPage.tsx`.
  - `10` file internal-only export cleanup di `apps/web/src/**`: `FormattedText.tsx`, `OnboardingWelcomeStep.tsx`, `myWorkReport/labels.ts`, `workQueueConstants.tsx`, `teamReportText.ts`, `useLeaderLiveUpdates.ts`, `mapMyWorkReport.ts`, `navAccess.ts`, `qaHandoff.ts`, `workLabels.ts` (melepas `export` simbol internal yang hanya dipakai di dalam file masing-masing).
- Bukan scope: Tidak mengubah kontrak `@qlick/contracts`, perilaku runtime/UI, skema DB, file backend `apps/api`, ataupun file `quality/tier2-paths.txt`.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1 Zero `explicit any` di seluruh `apps/web/src` (dan tetap `0` di `apps/api/src`) | E1 / E2 | Audit AST pada worktree (`Explicit 'any': 0 across 0 files`) |
| AC-2 Ekspor mati yang aman dibersihkan tanpa mematahkan referensi test atau build | E1 / E2 | `npm --prefix apps/web run test -- --maxWorkers=3`, `npm --prefix apps/web run build` |
| AC-3 Lint, typecheck, SDLC, dan Tier 1 gate lulus | E2 | `npm run validate`, `npm run quality:test`, `npm run sdlc:check -- --base origin/main`, `quality:check`, `node scripts/checkTier.mjs --base origin/main` |

## Approval Window

- Task / baseline: FE-TYPE-HYGIENE @ `4910d4e7` (worktree `.worktrees/wt-fe-type-hygiene`, branch `refactor/fe-type-hygiene`)
- Path yang diizinkan: file pada bagian Perubahan di atas.
- Urutan aksi: Quick Card → hapus `42` `explicit any` → bersihkan ekspor mati terverifikasi → audit AST (`0 any`), `apps/web test` & `build`, `validate`, `quality:test`, `sdlc:check`, `quality:check`, `checkTier` → update `## Hasil` → commit → push → PR Tier 1 + auto-merge → hapus worktree sementara.
- Masa berlaku dan stop condition: sesi ini; berhenti bila menyentuh jalur Tier 2, mengubah perilaku UI/transport error, atau mematahkan test/build.

**Disetujui:** Owner (`oneilreyand`), 2026-12-21, pesan user: "setuju"

## Hasil

- Hasil perapian (`29` file di `apps/web/src/**` + Quick Card):
  - Menghapus seluruh `42` kemunculan `explicit any` di `19` file produksi (mengganti pola `catch (err: any)` ke `unknown` + `err instanceof Error`, mengetik `ActivityMetadata` & `TaskStatusInput`, `ApiClientError` & `apiClient<T = unknown>`, `MermaidApi`/`MermaidWindow`, `VendorFullscreenElement`, `WorkspaceRole`, serta tuple `Promise` di `SubtaskAccordionItem.tsx`).
  - Melepas `export` internal-only di `10` file (`FormattedText.tsx`, `OnboardingWelcomeStep.tsx`, `myWorkReport/labels.ts`, `workQueueConstants.tsx`, `teamReportText.ts`, `useLeaderLiveUpdates.ts`, `mapMyWorkReport.ts`, `navAccess.ts`, `qaHandoff.ts`, `workLabels.ts`); kandidat publik/API (`useAccordionItem`, `qrisSandboxService`, `FEATURE_HEADER_TABS`, `getTopOverlay`, `calculateTaskOverallScheduleHealth`, `fetchSession`, `fetchTaskReport`) sengaja dipertahankan.
- Perintah — exit code — pass/fail/skip:
  - Audit AST `fe_audit.mjs` pada worktree: `Explicit 'any': 0 across 0 files`; `POTENTIALLY UNUSED EXPORTED SYMBOLS` turun dari `20` → `7` (semua sengaja dipertahankan).
  - `npm --prefix packages/contracts run build`, `npm --prefix apps/web run build` (`tsc && vite build`, `1.901` modul), `npm --prefix apps/web run test -- --maxWorkers=3` (`191/191` file tes, `1.136/1.136` tes lulus) — `exit 0`.
  - `npm run validate` (`lint` `0` error / `13` warning — turun dari `15`, `typecheck` `0` error, `docs:check` `12/12`, `docsys:test` `25/25` + `4` skipped `# browser unavailable`, `docs:completeness` `0` gap baru), `npm run quality:test` (`19/19`) — `exit 0`.
  - Pasca-commit: `npm run docs:check`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main` — dijalankan dan lulus (`exit 0`, `Tier 1`).
- PR dan tier: Tier 1 (`matchTier2` = `[]`), dibuka menuju `main` dengan auto-merge (`AI-020`).
- Gap: `0` `explicit any` tersisa di seluruh BE (`apps/api/src`) dan FE (`apps/web/src`); pemecahan komponen >2.000 baris (`TaskCommentBox.tsx` / `TaskDetailDrawer.tsx`) dijadwalkan di Tahap FE-2B.
