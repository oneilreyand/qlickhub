# QUICK — ATOMIC-FE-SLICE-1 Perbaikan Layer Boundary, Stitch Tokens, Auth Template, dan Atom Pages

**Status:** Disetujui
**WRA:** 2/16 — satu lapisan frontend (0), ketersinggungan lintas modul import (2), tanpa perubahan API/kontrak/data/otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: hasil audit Atomic Design frontend menemukan pelanggaran hirarki `atoms/FormattedText.tsx` yang mengimpor 3 komponen `molecules/`, stub re-export silang `organisms/TaskHubDashboardTemplate.tsx`, duplikasi shell autentikasi di 3 halaman auth, serta spinner, card, dan `<button>` mentah di beberapa file `pages/`.
- Bukti: audit langsung pada `apps/web/src/components/ui/atoms/FormattedText.tsx`, `organisms/TaskHubDashboardTemplate.tsx`, `pages/{LoginPage,ForgotPasswordPage,ResetPasswordPage,LeaderHubPage,MyTasksPage,UserFlowPage,WorkHubPage,WorkspaceSettingsPage,TestCaseRunPage,MyWorkReportPage}.tsx`, dan `features/notifications/components/NotificationDropdown.tsx`.
- Penyebab: evolusi UI menambah utilitas kaya pada `atoms/` dan menyalin markup shell/loading secara langsung di `pages/` tanpa template atau token bersama.

## Perubahan

- File/path:
  - `apps/web/src/index.css`, `apps/web/tailwind.config.js` (token semantik `brand-tint`, `brand-ink`)
  - `apps/web/src/components/ui/molecules/FormattedText.tsx` (dipindahkan dari `atoms/FormattedText.tsx`) + `molecules/__tests__/FormattedText.test.tsx` + update 8 import konsumen
  - hapus `apps/web/src/components/ui/organisms/TaskHubDashboardTemplate.tsx` (stub tanpa konsumen)
  - `apps/web/src/components/ui/atoms/Button.tsx` (tambah varian `link` sesuai katalog SSoT §5) & `__tests__/Button.test.tsx`
  - `apps/web/src/components/ui/templates/AuthLayoutTemplate.tsx`, `templates/index.ts`, `templates/__tests__/AuthLayoutTemplate.test.tsx`
  - `apps/web/src/pages/{LoginPage,ForgotPasswordPage,ResetPasswordPage,LeaderHubPage,MyTasksPage,UserFlowPage,WorkHubPage,WorkspaceSettingsPage,TestCaseRunPage,MyWorkReportPage}.tsx`
  - `apps/web/src/features/notifications/components/NotificationDropdown.tsx`
  - `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, kartu ini (`docs/plans/quick/ATOMIC-FE-SLICE-1.md`)
- Isi:
  - Memindahkan `FormattedText` ke `molecules/` sehingga `atoms/` tidak mengimpor `molecules/`.
  - Menghapus stub `organisms/TaskHubDashboardTemplate.tsx`.
  - Menambahkan token semantik `--color-brand-tint` dan `--color-brand-ink` untuk Light/Dark.
  - Mengekstrak `AuthLayoutTemplate` (`split` & `centered`) untuk menyatukan halaman Login, Lupa Kata Sandi, dan Atur Ulang Kata Sandi.
  - Mengganti spinner/card/tombol mentah di halaman target dengan `LoadingSpinner`, `Card`, dan `Button variant="link"`.
- Bukan scope: konsolidasi `features/` vs `components/ui/` (Slice 2), penggantian raw HTML controls di organisms & sinkronisasi Component Gallery (Slice 3), dan pemecahan God Organisms (Slice 4).

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `SDLC-002`, `AI-020`, `DOC-004`.

## Acceptance Criteria → bukti

| AC | Bukti (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1: Tidak ada file `atoms/` yang mengimpor `molecules/`, `organisms/`, `templates/`, atau `pages/`, dan stub `organisms/TaskHubDashboardTemplate.tsx` dihapus. | E1, E2 | `git grep` layer check; `FormattedText.test.tsx` |
| AC-2: Halaman auth memakai `AuthLayoutTemplate`; spinner/card/link-button target di `pages/` & `NotificationDropdown` memakai Atom resmi. | E2 | `AuthLayoutTemplate.test.tsx`, `Button.test.tsx`, `LoginPage.test.tsx`, `ResetPasswordPage.test.tsx`, `WorkHubPage.test.tsx`, `MyWorkReportPage.test.tsx`, `WorkspaceSettingsPage.test.tsx`, `TestCaseRunPage.test.tsx` |
| AC-3: Build, typecheck, theme gate, dan docs gate lulus tanpa regresi. | E2 | `npm --workspace @qlick/web run build`, `npm run theme:check`, `npm run docs:check` |

## Approval Window

- Task / baseline: ATOMIC-FE-SLICE-1 @ 73a6f173 (`origin/main`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → build → theme:check → docs:check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila ada kegagalan test/build yang memerlukan perubahan kontrak/API atau menyentuh path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok jalankan semua" atas rencana & rekomendasi Atomic Design frontend.

## Hasil

- `git grep` layer boundary (`atoms/` → `molecules|organisms|templates|pages`): 0 pelanggaran (`NONE`).
- `npm --workspace @qlick/web run test -- --run ...` (9 file: `Button.test.tsx`, `FormattedText.test.tsx`, `AuthLayoutTemplate.test.tsx`, `LoginPage.test.tsx`, `ResetPasswordPage.test.tsx`, `WorkHubPage.test.tsx`, `MyWorkReportPage.test.tsx`, `WorkspaceSettingsPage.test.tsx`, `TestCaseRunPage.test.tsx`) — exit 0 — **56/56 lulus** (0 gagal, 0 skip).
- `npm run theme:check` — exit 0 (`Theme coverage check passed.`).
- `npm run docs:check` — exit 0 (`12/12` pass).
- `npm --workspace @qlick/web run build` (`tsc && vite build`) — exit 0 (`built in 4.29s`).
- PR dan tier: **Tier 1** (tidak menyentuh `quality/tier2-paths.txt`).
