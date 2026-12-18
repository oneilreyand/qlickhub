# QUICK — PO-NAV-SIMPLIFICATION Penyederhanaan Menu Sidebar & Command Palette untuk PO

**Status:** Selesai
**WRA:** 2/16 — satu layer frontend saja (`Sidebar.tsx`, `CommandPaletteModal.tsx`, `Sidebar.test.tsx`) (1), validasi unit/theme/docs/lint/typecheck (1); tanpa perubahan API, shared contract, data/migrasi, atau authorization (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Sidebar untuk peran Product Owner (`po`) menampilkan grup `Kelola → Pengaturan Workspace` yang seluruh tab-nya bersifat *read-only* untuk PO, serta menampilkan label `Bug & Tiket` padahal tab `Tiket user` disembunyikan bagi PO dan Developer (`canReadUserTickets`).
- Bukti: Audit `Sidebar.tsx` (`canAccessSettings`), `WorkspaceSettingsPage.tsx` (`canManageMembers = userRole === 'owner' || userRole === 'admin'`), dan `BugHubPage.tsx`.
- Penyebab: Aturan visibilitas Sidebar sebelumnya menyamakan menu `Pengaturan Workspace` dan label `Bug & Tiket` untuk PO dengan Owner/Admin.

## Perubahan

- File/path:
  - `apps/web/src/components/layout/Sidebar.tsx`
  - `apps/web/src/components/ui/molecules/CommandPaletteModal.tsx`
  - `apps/web/src/components/layout/__tests__/Sidebar.test.tsx`
  - `docs/plans/quick/PO-NAV-SIMPLIFICATION.md`
- Isi:
  - Membatasi menu Sidebar `Kelola → Pengaturan Workspace` hanya untuk `owner` dan `admin` (`isManagerRole`); akses *read-only* PO ke `/workspaces/settings` tetap tersedia lewat menu profil di Header.
  - Menampilkan label **`Bug`** (alih-alih `Bug & Tiket`) pada Sidebar dan `CommandPaletteModal` untuk peran yang tidak memiliki `canReadUserTickets` (`po`, `dev`), sementara `owner`, `admin`, dan `qa` tetap melihat `Bug & Tiket`.
- Bukan scope: RBAC backend, akses route `/workspaces/settings`, maupun perubahan pada `Header.tsx` atau halaman `BugHubPage.tsx`.

Policy: `UI-001`, `UI-002`, `AUTH-001`, `SDLC-002`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                          | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                      |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------- |
| AC-1: Sidebar PO tidak menampilkan grup `Kelola` / `Pengaturan Workspace`; Owner & Admin tetap melihatnya.   | E2                              | `Sidebar.test.tsx`                                        |
| AC-2: Sidebar & `CommandPaletteModal` menampilkan `Bug` untuk PO/Dev dan `Bug & Tiket` untuk Owner/Admin/QA.| E2                              | `Sidebar.test.tsx`, `CommandPaletteModal.test.tsx`        |
| AC-3: Kepatuhan tema, lint, typecheck web, docs governance, dan SDLC gate.                                  | E2                              | `npm run theme:check`, `npm run docs:check`, `sdlc:check`, `eslint`, `tsc` |

## Approval Window

- Task / baseline: `PO-NAV-SIMPLIFICATION` @ `56e436c5`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR → auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, shared contract, migrasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok jalankan" atas Opsi A audit penyederhanaan menu PO.

## Hasil

- Vitest (`Sidebar.test.tsx`, `Header.test.tsx`, `CommandPaletteModal.test.tsx`) — exit 0 — semua test lulus tanpa skip.
- `npm run theme:check`, `npm run docs:check`, `npm run sdlc:check -- --base origin/main`, `eslint` pada file terdampak, `npm --prefix apps/web run typecheck`, dan `npm --workspace @qlick/web run build` — exit 0.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`).
- Gap: Verifikasi browser live menunggu runner CI; auto-merge diaktifkan.
