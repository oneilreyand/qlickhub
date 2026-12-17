# QUICK — ATOMIC-FE-SLICE-2 Ekstraksi TicketDetailView & Konsolidasi UI features/ ke components/ui/

**Status:** Disetujui
**WRA:** 2/16 — satu lapisan frontend (0), ketersinggungan lintas modul import (2), tanpa perubahan API/kontrak/data/otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: `TicketDetailPage.tsx` (503 baris) merender seluruh UI detail tiket, form penutupan, catatan, dan riwayat langsung di Page; selain itu banyak komponen UI presentasi/module tersebar di `apps/web/src/features/` (`bugs`, `capacity`, `leader`, `memberAccess`, `tasks`, `workspaces`) di luar hierarki `components/ui/`.
- Bukti: audit Atomic Design pada `apps/web/src/pages/TicketDetailPage.tsx` dan `apps/web/src/features/*`.
- Penyebab: fitur-fitur baru dibangun di folder `features/` tanpa memisahkan hooks/mappers dari komponen UI Atomic (`molecules/` & `organisms/`).

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/tickets/TicketDetailView.tsx` (baru) & `apps/web/src/pages/TicketDetailPage.tsx`
  - dipindahkan ke `components/ui/organisms/`:
    - `bugs/ReportBugSection.tsx`
    - `taskDetail/{TaskBlockersSection,TaskRelationsSection}.tsx`
    - `memberAccess/{MemberImportDialog,MemberPersonPanel}.tsx`
    - `capacity/MyCapacitySettings.tsx`
    - `workspaces/{WorkCalendarSettings,WorkspaceAuditLog}.tsx`
    - `leaderHub/Leader{Blockers,Quality,Summary,TeamReport,Workload}Tab.tsx` + `__tests__/`
  - dipindahkan ke `components/ui/molecules/`: `WorkspaceSettingsNav.tsx`
  - update import konsumen (`SubtaskWorkPage.tsx`, `MemberAccessPage.tsx`, `Header.tsx`, `WorkspaceSettingsPage.tsx`) & barrel kompatibilitas (`features/{leader,tasks,workspaces}/index.ts`)
  - kartu ini (`docs/plans/quick/ATOMIC-FE-SLICE-2.md`)
- Isi:
  - Memisahkan presentasi & state draf form `TicketDetailPage` ke organism `TicketDetailView`, menyisakan `TicketDetailPage` sebagai orchestrator route/data/izin.
  - Mengonsolidasikan komponen UI dari `features/` ke `components/ui/{molecules,organisms}/` sehingga `features/` berfokus pada logic/hooks/mappers/konfigurasi.
- Bukan scope: pemindahan `Notification*` (menghindari konflik dengan PR Slice 1 yang menyentuh `NotificationDropdown.tsx`), penggantian raw HTML controls (Slice 3), dan pemecahan God Organisms (Slice 4).

Policy: `UI-001`, `UI-002`, `UI-004`, `UI-005`, `SDLC-002`, `AI-020`, `DOC-004`.

## Acceptance Criteria → bukti

| AC | Bukti (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1: `TicketDetailPage` mendelegasikan seluruh tampilan ke `TicketDetailView` tanpa mengubah perilaku aksi status/bug/catatan. | E2 | `TicketDetailPage.test.tsx` |
| AC-2: Komponen UI `bugs`, `capacity`, `leader`, `memberAccess`, `tasks`, dan `workspaces` berada di `components/ui/{molecules,organisms}/` dan seluruh test lulus. | E2 | `Leader{Blockers,Quality,Summary,TeamReport,Workload}Tab.test.tsx`, `LeaderHubPage.test.tsx`, `WorkspaceSettingsPage.test.tsx` |
| AC-3: Typecheck, build, theme gate, dan docs gate lulus. | E2 | `npm --workspace @qlick/web run build`, `npm run theme:check`, `npm run docs:check` |

## Approval Window

- Task / baseline: ATOMIC-FE-SLICE-2 @ 73a6f173 (`origin/main`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → typecheck → test → build → theme:check → docs:check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila ada kegagalan test/build yang memerlukan perubahan kontrak/API atau menyentuh path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok jalankan semua" atas rencana & rekomendasi Atomic Design frontend.

## Hasil

- `npm --workspace @qlick/web run typecheck` (`tsc --noEmit`) — exit 0.
- `npm --workspace @qlick/web run test -- --run ...` (11 file: `TicketDetailPage.test.tsx`, `LeaderHubPage.test.tsx`, `MemberAccessPage.test.tsx`, `SubtaskWorkPage.test.tsx`, `WorkspaceSettingsPage.test.tsx`, `Header.test.tsx`, `LeaderBlockersTab.test.tsx`, `LeaderQualityTab.test.tsx`, `LeaderSummaryTab.test.tsx`, `LeaderTeamReportTab.test.tsx`, `LeaderWorkloadTab.test.tsx`) — exit 0 — **75/75 lulus** (0 gagal, 0 skip).
- `npm run theme:check` — exit 0 (`Theme coverage check passed.`).
- `npm run docs:check` — exit 0 (`12/12` pass).
- `npm --workspace @qlick/web run build` (`tsc && vite build`) — exit 0 (`built in 7.50s`).
- PR dan tier: **Tier 1** (tidak menyentuh `quality/tier2-paths.txt`).
