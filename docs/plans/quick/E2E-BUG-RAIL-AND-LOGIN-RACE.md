# QUICK — E2E-BUG-RAIL-AND-LOGIN-RACE Perbaikan E2E Bug Feature Rail & Race ClearCookies Login

**Status:** Disetujui
**WRA:** 1/16 — hanya 2 file spec E2E Playwright di `apps/web/e2e/specs/` (0 perubahan produksi, API, kontrak, data, atau otorisasi).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: pada CI `e2e` di `main` (sejak PR #218), dua spec gagal:
  1. `apps/web/e2e/specs/feature-page-signals.spec.ts:93` timeout mencari `Bug Feature` di panel konteks kanan secara langsung tanpa membuka tab `Aktivitas & Bug`.
  2. `apps/web/e2e/specs/subtask-assignee-sync.spec.ts:95` gagal `net::ERR_ABORTED at http://localhost:3000/login` saat `page.goto('/login')` tepat setelah `clearCookies()`.
- Bukti: log CI run `50008807933` (job `e2e`) dan perubahan PR #218 (`f5fce5e1`) yang memindahkan `FeatureBugRail` eksklusif ke tab `Aktivitas & Bug` pada `FeatureContextRail`.
- Penyebab: `feature-page-signals.spec.ts` belum diperbarui mengikuti tata letak tab `FeatureContextRail` dari PR #218, sedangkan `subtask-assignee-sync.spec.ts` menghapus cookie saat halaman SPA sebelumnya masih aktif sehingga respons 401 memicu `window.location.href = '/login?reason=session_expired'` bersamaan dengan `page.goto('/login')`.

## Perubahan

- File/path:
  - `apps/web/e2e/specs/feature-page-signals.spec.ts`
  - `apps/web/e2e/specs/subtask-assignee-sync.spec.ts`
  - kartu ini (`docs/plans/quick/E2E-BUG-RAIL-AND-LOGIN-RACE.md`)
- Isi:
  - Memverifikasi badge `1` pada tab `Aktivitas & Bug` lalu mengkliknya sebelum memeriksa kartu `Bug Feature` di `feature-page-signals.spec.ts`.
  - Membongkar halaman SPA aktif (`page.goto('about:blank')`) sebelum `clearCookies()` dan memakai `{ waitUntil: 'domcontentloaded', timeout: 60_000 }` pada `page.goto('/login')` di `subtask-assignee-sync.spec.ts`.
- Bukan scope: perubahan komponen UI produksi atau `playwright.config.ts`.

Policy: `QA-001`, `UI-002`, `SDLC-002`, `AI-020`, `DOC-004`.

## Acceptance Criteria → bukti

| AC | Bukti (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1: `feature-page-signals.spec.ts` lulus untuk desktop & mobile setelah membuka tab `Aktivitas & Bug`. | E4 | CI job `e2e` (PostgreSQL + Playwright desktop & mobile) |
| AC-2: `subtask-assignee-sync.spec.ts` lulus tanpa `net::ERR_ABORTED` saat ganti akun login. | E4 | CI job `e2e` (PostgreSQL + Playwright desktop & mobile) |
| AC-3: `docs:check`, `quality:check`, `sdlc:check`, dan `typecheck` lulus. | E2 | Run lokal & CI `verify` |

## Approval Window

- Task / baseline: E2E-BUG-RAIL-AND-LOGIN-RACE @ 23a68066 (`origin/main`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → docs/typecheck/lint check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila `e2e` CI masih gagal atau muncul kegagalan spec lain.

**Disetujui:** Owner melalui chat, 2026-12-17 — "chek dan perbaiki sebelum lanjut" atas laporan kegagalan `e2e` pada `main`.

## Hasil

- `npm run docs:check`, `npm --workspace @qlick/web run typecheck` — akan diverifikasi sebelum PR, dan bukti E2E PostgreSQL penuh dijalankan oleh CI `e2e` pada PR.
