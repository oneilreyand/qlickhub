# QUICK — TASK-HUB-LIST-CLICKUP-ENHANCE Enhancement Daftar Task Hub ala ClickUp

**Status:** Selesai
**WRA:** 3/16 — satu layer frontend (1), koordinasi beberapa komponen UI + query state URL (1), validasi unit/theme/docs/SDLC/build (1); tanpa perubahan API, shared contract, data/migrasi, authorization, atau release gate (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Tampilan **Daftar** (`List View`) di Task Hub belum menyamai kejelasan visual ClickUp — belum ada filter `Prioritas`, kolom `PIC` (avatar anggota), progress bar visual subtask, warna badge area `BE`/`FE`/`QA` pada baris nested subtask masih abu-abu seragam, aksen status kiri dan garis pohon subtask belum jelas, serta belum ada aksi quick-add per grup atau baris input cepat menuju `FeatureSpecCreateModal`.
- Bukti: Perbandingan langsung hasil desain mockup `Task Hub — Daftar` dengan `TaskCollection.tsx`, `TaskHubControlsBar.tsx`, `taskHubQueryState.ts`, `FeatureSpecCreateModal.tsx`, dan `TaskHubDashboardTemplate.tsx` pada baseline `d877e4f5`.
- Penyebab: Enhancement Task Hub sebelumnya (`TASK-HUB-CLICKUP-REDESIGN`) memfokuskan pada header dan underline view tabs, belum melengkapi ergonomi daftar/tabel ClickUp.

## Perubahan

- File/path:
  - `apps/web/src/lib/utils/taskHubQueryState.ts`
  - `apps/web/src/components/ui/atoms/Avatar.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubControlsBar.tsx`
  - `apps/web/src/components/ui/organisms/FeatureSpecCreateModal.tsx`
  - `apps/web/src/components/ui/organisms/TaskCollection.tsx`
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/__tests__/TaskHubControlsBar.test.tsx`
  - `apps/web/src/components/ui/organisms/__tests__/FeatureSpecCreateModal.test.tsx`
  - `apps/web/src/components/ui/organisms/__tests__/TaskCollection.test.tsx`
  - `docs/plans/quick/TASK-HUB-LIST-CLICKUP-ENHANCE.md`
- Isi:
  - Menambah filter `Prioritas` (`?priority=`) di `taskHubQueryState.ts`, `TaskHubControlsBar.tsx`, dan `TaskHubDashboardTemplate.tsx`.
  - Menambah ukuran `xs` (`h-6 w-6`) dan `twMerge` di atom `Avatar.tsx` agar padat untuk baris tabel.
  - Memuat anggota workspace aktif via `fetchMembers` (endpoint `GET /workspaces/:workspaceId/members` yang sudah terbuka bagi anggota aktif) untuk mengisi kolom `PIC` (`assigneeId` atau fallback `reporterId`) lengkap dengan tooltip dan fallback `—`.
  - Mengganti ringkasan angka subtask di `TaskCollection.tsx` dengan `ProgressBar` visual + rasio/persentase, menyamakan warna badge area (`BE` amber, `FE` sky, `QA` emerald), menambahkan garis aksen status kiri pada grup & baris expanded, serta konektor pohon pada nested subtask di desktop dan mobile.
  - Menambahkan tombol `+ Tambah Feature` per grup dan baris input cepat `+ Ketik judul Feature baru (masuk ke Plan)...` khusus `owner`/`admin`/`po` yang meneruskan `initialTitle` ke `FeatureSpecCreateModal` (tetap mewajibkan `ide awal`, patuh `SINGLE-FEATURE-ENTRY`).
- Bukan scope: Inline edit mutasi status/prioritas/tanggal/PIC langsung di sel tabel, inline create subtask, perubahan Kanban/Jadwal, API backend, `@qlick/contracts`, migrasi database, atau authorization/RBAC.

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `AUTH-002`, `FLOW-002`, `DATA-001`, `SDLC-001`, `SDLC-002`, `AI-007`, `AI-009`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                             | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- | ------------------------------------------------------------ |
| AC-1: Filter `Prioritas` tampil di `TaskHubControlsBar`, tersinkron ke URL `?priority=`, dan memfilter daftar Feature.                                                                                                         | E2                              | `TaskHubControlsBar.test.tsx`, `taskHubQueryState.ts`        |
| AC-2: `TaskCollection` menampilkan kolom `PIC` (`Avatar` + tooltip/fallback), `ProgressBar` subtask visual + persentase, warna badge area `BE`/`FE`/`QA` konsisten, aksen status kiri, dan konektor pohon nested subtask.      | E2                              | `TaskCollection.test.tsx`                                    |
| AC-3: Tombol `+ Tambah Feature` per grup dan input quick-add (khusus `owner`/`admin`/`po`) meneruskan judul awal ke `FeatureSpecCreateModal` tanpa melewati `ide awal` (`SINGLE-FEATURE-ENTRY`); non-planner tidak melihatnya. | E2                              | `TaskCollection.test.tsx`, `FeatureSpecCreateModal.test.tsx` |
| AC-4: Pemeriksaan kualitas lulus: Vitest terdampak, `eslint`, typecheck web, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check -- --base origin/main`, dan build web.                                              | E2                              | Output perintah + exit code di bagian Hasil                  |

## Approval Window

- Task / baseline: `TASK-HUB-LIST-CLICKUP-ENHANCE` @ `d877e4f5`
- Path yang diizinkan: seluruh path di bagian Perubahan
- Urutan aksi: buat branch dari `origin/main` → buat Quick Card → edit komponen & test → jalankan seluruh verifikasi → commit → push branch → buka PR → aktifkan auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila membutuhkan perubahan API, `@qlick/contracts`, migrasi database, authorization, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok jalankan" atas rencana Opsi A dan Approval Window `TASK-HUB-LIST-CLICKUP-ENHANCE`.

## Hasil

- Vitest `apps/web` (7 file: `TaskCollection.test.tsx` 9, `TaskHubControlsBar.test.tsx` 5, `FeatureSpecCreateModal.test.tsx` 4, `TaskHubHeader.test.tsx` 3, `TaskHubViews.test.tsx` 8, `WorkHubPage.test.tsx` 6, `taskHubQueryState.test.ts` 10) — exit 0 — 45 lulus, 0 gagal, 0 skip.
- ESLint pada seluruh file terdampak — exit 0 — 0 error, 0 warning.
- `npm --prefix apps/web run typecheck` — exit 0.
- `npm run theme:check` — exit 0.
- `npm run docs:check` — exit 0 (12/12 unit test docs + governance lulus).
- `npm run docs:completeness` — exit 0 (68 gap baseline lama, 0 gap baru).
- `npm --prefix apps/web run build` — exit 0 (`built in 4.29s`; peringatan bundle `index` > 500 kB lama tetap ada).
- Alasan penyesuaian ekspektasi test (`TaskCollection.test.tsx`): mobile card kini memisahkan badge area berwarna dan judul subtask (bukan `[FE] Nested Child UI`), sehingga assertion desktop pada test nested subtask dipersempit memakai `within(desktopRegion)` agar tetap menguji desktop tanpa terduplikasi oleh mobile card.
- Quality review (`AI-010`): Reuse atom `Avatar` (`xs` + `twMerge`), `ProgressBar`, `Select`, `Button`, `FeatureSpecCreateModal`, dan thunk `fetchMembers`; `AREA_BADGE_CLASSES` disatukan di `TaskCollection.tsx`; tanpa kode usang baru; `membersByUserId` difilter berdasarkan `activeWorkspaceId`; `sr-only` ditambahkan untuk label PIC di tabel desktop.
- PR dan tier: Tier 1 (`AI-020`, tidak menyentuh path `quality/tier2-paths.txt`).
- Gap: Verifikasi visual browser live (`E4`) pada viewport phone/tablet/desktop belum dijalankan pada sesi ini; catatan `index` bundle > 500 kB adalah warning lama di luar scope.
