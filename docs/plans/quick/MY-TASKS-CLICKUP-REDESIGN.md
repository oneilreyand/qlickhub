# QUICK — MY-TASKS-CLICKUP-REDESIGN Redesign UI Halaman Tugas Saya bergaya ClickUp

**Status:** Selesai
**WRA:** 2/16 — satu layer frontend saja (`apps/web/src/components/ui/organisms/MyTasksDashboard.tsx` & `myTasks/*`) (1), validasi unit/theme/docs/build (1); tanpa perubahan API, shared contract, data/migrasi, atau authorization (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Halaman `/my-tasks` sebelumnya menampilkan tombol `Muat ulang` terpisah dari header, toolbar filter dan quick-filter bucket bertumpuk tanpa tombol reset, kartu item besar seragam tanpa pembedaan visual jelas untuk item `Mulai dari sini` maupun tenggat terlambat, dan seluruh logika tampilan terkonsentrasi dalam satu file `RoleAwareWorkQueuePanel.tsx` (701 baris).
- Bukti: Inspeksi langsung `MyTasksDashboard.tsx` dan `RoleAwareWorkQueuePanel.tsx` pada baseline `ac6e681f`.
- Penyebab: Antrean kerja personal belum mengikuti ergonomi split-view dan daftar grup kompak bergaya ClickUp yang diterapkan pada modul lain di `FEAT-PO-CLICKUP-FLOW`.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/MyTasksDashboard.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/RoleAwareWorkQueuePanel.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/WorkQueueToolbar.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/WorkQueueRow.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/WorkQueueContextRail.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/workQueueConstants.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/__tests__/RoleAwareWorkQueuePanel.test.tsx`
  - `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`
  - `docs/plans/quick/MY-TASKS-CLICKUP-REDESIGN.md`
- Isi:
  - Menyatukan judul `Tugas Saya`, badge peran, ringkasan fokus inline (`siap ditindak`, `terlambat`, `tersedia diambil`), tombol `Muat ulang`, dan tombol `Buat Feature` (khusus Owner/Admin/PO) pada `MyTasksDashboard`.
  - Memecah `RoleAwareWorkQueuePanel` secara Atomic menjadi `WorkQueueToolbar` (quick pills + pencarian + filter + `Reset filter`), `WorkQueueRow` (spotlight hero `Mulai dari sini` beraksen `#B1E743`, baris grup kompak dengan indikator status, bendera prioritas, tenggat cerdas `Terlambat` / `Hari ini`, pesan serah-terima + `Balas` inline, dan toggle `Riwayat` / `Pratinjau`), serta `WorkQueueContextRail` (sticky right rail desktop untuk ringkasan fokus atau inspeksi item & `HandoffTimeline`).
- Bukan scope: Kontrak `@qlick/contracts` (`workQueue.ts`), endpoint backend, schema database, authorization/RBAC, serta file `TaskDetailDrawer.tsx` / `FeatureStageStepper.tsx` / `FeatureDetailPage.tsx`.

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `SDLC-002`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                  | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                          |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| AC-1: Header ringkas, toolbar filter + Reset filter, spotlight `Mulai dari sini`, grup list, dan sticky right rail. | E2                              | `vitest` pada `MyTasksDashboard.test.tsx` dan `RoleAwareWorkQueuePanel*.test.tsx`                             |
| AC-2: Perilaku existing (`AC-4.1`, `AC-4.2`, `AC-4.3`, `AC-4.4`, `AC-4.5`, `AC-5.10`, `UXP-7`) tetap utuh.          | E2                              | 32/32 test pada 4 file test MyTasks lulus tanpa skip                                                          |
| AC-3: Kepatuhan tema Light/Dark, lint, typecheck web, docs governance, SDLC gate, dan production build.             | E2                              | `npm run theme:check`, `npm run docs:check`, `npm run sdlc:check`, `eslint`, `tsc --noEmit`, `vite build`     |

## Approval Window

- Task / baseline: `MY-TASKS-CLICKUP-REDESIGN` @ `ac6e681f` (PR berbasis `origin/main` `b317df21`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR → auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, shared contract, migrasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok kerjakan" atas rencana redesign UI ClickUp-Style Halaman Tugas Saya dan pembuatan PR Tier 1.

## Hasil

- Vitest MyTasks (`MyTasksDashboard.test.tsx`, `RoleAwareWorkQueuePanel.test.tsx`, `RoleAwareWorkQueuePanelClaim.test.tsx`, `RoleAwareWorkQueuePanelCopy.test.tsx`) — exit 0 — 32/32 passed, 0 skipped.
- `npm run theme:check`, `npm run docs:check`, `npm run sdlc:check -- --base origin/main`, `eslint` pada file terdampak, `npm --prefix apps/web run typecheck`, dan `npm --prefix apps/web run build` — exit 0.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`).
- Gap: Belum ada verifikasi manual pada live dev server di browser; PR menunggu CI hijau dan auto-merge.
