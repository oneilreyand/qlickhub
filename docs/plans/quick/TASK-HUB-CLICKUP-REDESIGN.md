# QUICK — TASK-HUB-CLICKUP-REDESIGN Redesign UI Task Hub bergaya ClickUp

**Status:** Selesai
**WRA:** 2/16 — satu layer frontend saja (`TaskHubHeader`, `TaskHubControlsBar`, `TaskHubDashboardTemplate`, `TaskCollection`) (1), validasi unit/theme/docs/build (1); tanpa perubahan API, shared contract, data/migrasi, atau authorization (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Header dan kontrol Task Hub memakan ruang vertikal terlalu besar dengan pill view switcher terpisah dari garis bawah, header grup status di `TaskCollection` terlihat datar, dan ringkasan metrik Feature/Subtask tidak terlihat ringkas di header.
- Bukti: Inspeksi langsung `TaskHubHeader.tsx`, `TaskHubControlsBar.tsx`, `TaskHubDashboardTemplate.tsx`, dan `TaskCollection.tsx` pada baseline `a932dc1a`.
- Penyebab: Tata letak atas Task Hub belum diselaraskan dengan ergonomi Space List View bergaya ClickUp.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubHeader.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubControlsBar.tsx`
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/components/ui/organisms/TaskCollection.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/__tests__/TaskHubHeader.test.tsx`
  - `docs/plans/quick/TASK-HUB-CLICKUP-REDESIGN.md`
- Isi:
  - Menambahkan ringkasan inline (`Feature`, `Subtask`, `% selesai`, `mendesak`) pada `TaskHubHeader` dari `hubTasks` yang sudah dimuat.
  - Mengubah view switcher `Daftar · Kanban · Jadwal` di `TaskHubControlsBar` menjadi *underline view tabs* bergaya ClickUp sejajar dengan toggle `Semua Feature` / `Melibatkan Saya` serta merapikan baris `Cakupan Folder` dan filter.
  - Memoles header grup status *collapsible* dan ikon bendera prioritas (`Flag`) di `TaskCollection`.
- Bukan scope: Kontrak `@qlick/contracts`, endpoint backend, schema database, authorization/RBAC, serta komponen Kanban/Jadwal terpisah.

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-005`, `SDLC-002`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                          | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                              |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------- |
| AC-1: Space Header menampilkan ringkasan inline dan underline view tabs `Daftar · Kanban · Jadwal`.         | E2                              | `TaskHubHeader.test.tsx`, `TaskHubControlsBar.test.tsx`                           |
| AC-2: `TaskCollection` menampilkan grup status *collapsible*, bendera prioritas, dan nested subtasks utuh. | E2                              | `TaskCollection.test.tsx`, `TaskHubViews.test.tsx`, `WorkHubPage.test.tsx`        |
| AC-3: Kepatuhan tema Light/Dark, lint, typecheck web, docs governance, dan SDLC gate.                       | E2                              | `npm run theme:check`, `npm run docs:check`, `npm run sdlc:check`, `eslint`, `tsc`|

## Approval Window

- Task / baseline: `TASK-HUB-CLICKUP-REDESIGN` @ `a932dc1a`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR → auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, shared contract, migrasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok kerjakan" atas mockup ClickUp-Style Task Hub.

## Hasil

- Vitest TaskHub (`TaskHubHeader.test.tsx`, `TaskHubControlsBar.test.tsx`, `TaskHubViews.test.tsx`, `TaskCollection.test.tsx`, `WorkHubPage.test.tsx`) — exit 0 — semua test lulus tanpa skip.
- `npm run theme:check`, `npm run docs:check`, `npm run sdlc:check -- --base origin/main`, `eslint` pada file terdampak, dan `npm --prefix apps/web run typecheck` — exit 0.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`).
- Gap: Belum ada verifikasi manual pada live dev server di browser; menunggu CI hijau dan auto-merge.
