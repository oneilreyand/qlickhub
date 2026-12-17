# QUICK — UI-ATOMIC-CLEANUP-S3B Relokasi UI Notifikasi ke `components/ui` & Migrasi Kontrol HTML Mentah

**Status:** Selesai
**WRA:** 2/16 — UI refactor murni (Tier 1), tanpa perubahan endpoint API, schema PostgreSQL, atau aturan otorisasi.
**Applicable Policy IDs:** UI-001, UI-002, UI-003, UI-004, SDLC-002, AI-020, DOC-006

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  1. Komponen presentasional notifikasi (`NotificationBell.tsx`, `NotificationDropdown.tsx`, `NotificationItem.tsx`) beserta unit test-nya masih berada di `apps/web/src/features/notifications/`, bukan di lapisan `apps/web/src/components/ui/`.
  2. Layout dan organism prioritas (`Header.tsx`, `TaskHubControlsBar.tsx`, `TaskHubKanbanBoard.tsx`, `TaskDetailOverviewTab.tsx`, `TaskDetailProductBriefTab.tsx`, `NotificationBell.tsx`, `NotificationDropdown.tsx`) masih memiliki kontrol HTML mentah (`<button>`, `<input>`, `<textarea>`) alih-alih Atom resmi (`Button`, `IconButton`, `Input`, `Textarea`).
- Bukti: Audit `git ls-tree origin/main -- apps/web/src/features/` dan `grep -nE '<(button|input|textarea)\b'` pada `origin/main` per commit `75de06f0`.
- Penyebab: Sisa komponen notifikasi lama dibuat di folder fitur dan sebagian organism menambahkan elemen HTML langsung sebelum konsolidasi Atomic Design Slice 1–3.

## Perubahan

- Relokasi ke Atomic layer (dengan barrel re-export kompatibilitas di `apps/web/src/features/notifications/index.ts`):
  - `apps/web/src/components/ui/molecules/notifications/NotificationItem.tsx`
  - `apps/web/src/components/ui/organisms/notifications/NotificationBell.tsx`
  - `apps/web/src/components/ui/organisms/notifications/NotificationDropdown.tsx`
  - `apps/web/src/components/ui/organisms/notifications/__tests__/NotificationBell.test.tsx`
  - `apps/web/src/components/ui/organisms/notifications/__tests__/NotificationDropdown.test.tsx`
- Migrasi kontrol HTML mentah ke Atom (`Button`, `IconButton`, `Input`, `Textarea`):
  - `apps/web/src/components/layout/Header.tsx` (`NotificationBell` import + 8 tombol ke `Button`)
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubControlsBar.tsx` (6 tombol ke `Button`)
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubKanbanBoard.tsx` (5 tombol ke `Button`)
  - `apps/web/src/components/ui/organisms/taskDetail/TaskDetailOverviewTab.tsx` (5 role chip ke mapping seragam `<Button>`)
  - `apps/web/src/components/ui/organisms/taskDetail/TaskDetailProductBriefTab.tsx` (2 `<input>` → `Input`, 1 `<textarea>` → `Textarea`, 3 `<button>` → `Button`)
  - `apps/web/src/components/ui/organisms/notifications/NotificationBell.tsx` (`IconButton`)
  - `apps/web/src/components/ui/organisms/notifications/NotificationDropdown.tsx` (`Button`, `IconButton`)
- Dokumentasi katalog komponen:
  - `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`
  - `docs/plans/quick/UI-ATOMIC-CLEANUP-S3B.md`

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1 `NotificationBell/Dropdown/Item` & test berada di `components/ui/` tanpa memutus `features/notifications` | E2 | Full Vitest `apps/web` + `tsc --noEmit` lulus |
| AC-2 Nol kontrol mentah (`<button\|input\|textarea>`) tersisa di 7 file UI target | E2 | `grep -cE '<(button\|input\|textarea)\b'` mengembalikan `0` untuk ke-7 file |
| AC-3 Token Stitch, kelengkapan docs, dan build produksi lulus | E2 | `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness`, `npm run lint`, `npm run build:web` + CI (`verify` & `e2e`) |

## Approval Window

- Task / baseline: UI-ATOMIC-CLEANUP-S3B @ `origin/main` (`75de06f0`)
- Path yang diizinkan: `apps/web/src/features/notifications/**`, `apps/web/src/components/ui/{molecules,organisms}/notifications/**`, `apps/web/src/components/layout/Header.tsx`, `apps/web/src/components/ui/organisms/taskHub/TaskHubControlsBar.tsx`, `apps/web/src/components/ui/organisms/taskHub/TaskHubKanbanBoard.tsx`, `apps/web/src/components/ui/organisms/taskDetail/{TaskDetailOverviewTab,TaskDetailProductBriefTab}.tsx`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `docs/plans/quick/UI-ATOMIC-CLEANUP-S3B.md`
- Urutan aksi: edit → test & checks → commit → PR → auto-merge (Tier 1)
- Masa berlaku dan stop condition: Selesai untuk PR Slice 3B; berhenti jika ada test, docs check, atau CI `verify`/`e2e` yang gagal.

**Disetujui:** Owner (user), 2026-12-17 ("ok jalankan" setelah review Plan + WRA + Approval Window)

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run typecheck` — exit 0 — pass (0 errors)
  - `npm --prefix apps/web run test -- --run` — exit 0 — 186 files, 1098 passed, 0 failed, 0 skipped
  - `npm run lint` — exit 0 — 0 errors, 15 pre-existing warnings
  - `npm run theme:check` — exit 0 — `Theme coverage check passed.`
  - `npm run docs:check` — exit 0 — `Documentation governance passed.`
  - `npm run docs:completeness` — exit 0 — `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `npm run build:web` — exit 0 — built in 8.95s
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`).
- Gap: Tidak ada.
