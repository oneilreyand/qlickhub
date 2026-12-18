# QUICK — TASKHUB-SUBTASK-OPEN-PAGE Subtask dari Task Hub membuka halaman Detail Subtask bergaya ClickUp

**Status:** Selesai
**WRA:** 3/16 — satu layer frontend (`TaskHubDashboardTemplate.tsx`) (1), unit test baru + validasi web/docs/SDLC (1), pengalih tautan lama memakai route yang sudah ada (1); tanpa perubahan API, shared contract, data/migrasi, atau authorization (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Setelah `TASK-DETAIL-SUBTASK-CLICKUP` (PR `#249`, `ad60596f`), subtask yang diklik dari Task Hub (tampilan List, Kanban, dan Jadwal) masih membuka panel lama `TaskDetailDrawer`, bukan halaman `/work/subtasks/:subtaskId` bergaya ClickUp.
- Bukti: `TaskHubDashboardTemplate.tsx` @ `ad60596f` — `handleSelectTask` menavigasi Feature ke `/work/features/:id`, tetapi subtask hanya memasang `?taskId=` lalu merender `<TaskDetailDrawer>` (komentar kode: "subtask tetap lewat panel yang ada (P2b)"). `ClickUpPropertiesGrid` / `ExpandableSpecSection` hanya dipakai `SubtaskWorkView` dan `QaSubtaskWorkView`. Jalur lain (Tugas Saya, Laporan Saya, Leader Hub, relasi task, Test Case) sudah membuka `/work/subtasks/:id` lewat `getTaskPagePath`.
- Penyebab: Phase 1 `TASK-DETAIL-SUBTASK-CLICKUP` hanya mengubah halaman kerja subtask; titik masuk Task Hub tidak ikut dialihkan (verifikasi browser E4 Phase 1 belum dijalankan).

## Perubahan

- File/path:
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/components/ui/templates/__tests__/TaskHubDashboardTemplate.test.tsx` (baru)
  - `docs/plans/quick/TASKHUB-SUBTASK-OPEN-PAGE.md`
- Isi:
  - `handleSelectTask` memakai ulang `getTaskPagePath` (ADR-035, AC-2.3): Feature → `/work/features/:id`, subtask → `/work/subtasks/:id`, dengan `state.returnTo` berisi URL Task Hub sekarang sehingga tombol kembali memulihkan filter, folder, dan tampilan.
  - Tautan lama `/work?…&taskId=<id>` dialihkan (`replace`) ke pengalih yang sudah ada `/projects/:workspaceId/tasks/:taskId` (`TaskDeepLinkPage`), yang memuat Task, menampilkan 403/404, lalu membuka halaman Feature atau subtask; `returnTo` adalah URL Task Hub tanpa `taskId`.
  - Menghapus pemakaian `TaskDetailDrawer` dari Task Hub beserta state yang hanya dipakai panel itu (`selectedTaskId`, `detailLoadingTaskId`, `detailError`, `fetchTaskById`, `handleOpenTask`, `handleCloseTask`). Komponen `TaskDetailDrawer` tetap dipakai `FeatureDetailPage` dan `TaskDeepLinkPage`.
- Bukan scope: perubahan `TaskDetailDrawer`, halaman Detail Feature (Phase 2 ClickUp), `SubtaskWorkView`/`QaSubtaskWorkView`, API, kontrak, RBAC, atau migrasi. Akses baca tetap ditegakkan backend (`AUTH-013`) oleh halaman tujuan.

Policy: `UI-001`, `UI-002`, `AUTH-013`, `SDLC-002`, `TEST-001`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                     | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| AC-1: Klik subtask di Task Hub membuka `/work/subtasks/:id` dengan `returnTo` = URL Task Hub (filter utuh); panel lama tidak dirender. | E2                              | `TaskHubDashboardTemplate.test.tsx`                                                                              |
| AC-2: Klik Feature tetap membuka `/work/features/:id`.                                                                                 | E2                              | `TaskHubDashboardTemplate.test.tsx`                                                                              |
| AC-3: Tautan lama `?taskId=` dialihkan ke `/projects/:workspaceId/tasks/:taskId` dengan `returnTo` tanpa `taskId`.                     | E2                              | `TaskHubDashboardTemplate.test.tsx`                                                                              |
| AC-4: Tidak ada regresi Task Hub / Work Hub; lint, typecheck, tema, docs, SDLC, dan build lulus.                                       | E2                              | Vitest terkait, `eslint`, `typecheck`, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check`, build web |

## Approval Window

- Task / baseline: `TASKHUB-SUBTASK-OPEN-PAGE` @ `ad60596f`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1). PR menunggu Owner untuk merge (tanpa auto-merge, sesuai keputusan Owner 2026-12-16).
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, shared contract, migrasi, path Tier 2, atau `TaskDetailDrawer`.

**Disetujui:** Owner melalui chat, 2026-12-18 — "aku mau kamu yang lanjutkan" atas usulan mengarahkan subtask Task Hub ke `/work/subtasks/:id`.

## Hasil

- `npx vitest run src/components/ui/templates/__tests__/TaskHubDashboardTemplate.test.tsx src/pages/__tests__/WorkHubPage.test.tsx src/app/__tests__/AppRoutes.test.tsx src/lib/utils/__tests__/taskHubQueryState.test.ts` (`apps/web`) — exit 0 — 4 file, 23 passed, 0 failed, 0 skipped.
- Bukti test bermakna: test baru dijalankan terhadap `TaskHubDashboardTemplate.tsx` @ `ad60596f` (sebelum perubahan) — 2 failed (AC-1, AC-3), 1 passed (AC-2); setelah perubahan 3/3 passed.
- `npx vitest run` (`apps/web`, seluruh suite) — exit 0 — 186 file, 1112 passed, 0 failed, 0 skipped.
- `eslint` pada 2 file TS/TSX terdampak — exit 0, 0 error, 0 warning; `prettier` lewat `lint-staged`.
- `npm --workspace @qlick/contracts run build` lalu `npm --prefix apps/web run typecheck` — exit 0.
- `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness` (0 gap baru), `npm run sdlc:check -- --base origin/main` ("runtime change authorized by docs/plans/quick/TASKHUB-SUBTASK-OPEN-PAGE.md") — semuanya exit 0.
- `npm --prefix apps/web run build` — exit 0 — 1897 modul.
- Lingkungan: salinan bersih `origin/main` @ `ad60596f` + patch ini, Node 22, `npm ci` (Linux).
- Quality review (§2A.H): reuse `getTaskPagePath` dan pengalih `TaskDeepLinkPage` (tanpa logika routing baru); duplikasi dihapus (panel kedua untuk subtask di Task Hub); kode usang dihapus (`TaskDetailDrawer` dan state panel dari Task Hub); `TaskDetailDrawer` tetap dipakai `FeatureDetailPage`/`TaskDeepLinkPage`; tidak ada spec E2E yang bergantung pada panel subtask di Task Hub (`grep` `apps/web/e2e/specs`).
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`); merge menunggu Owner.
- Gap: E2E Playwright dan verifikasi browser E4 (phone/tablet/desktop) belum dijalankan di sesi ini; E2E berjalan di CI PR.
