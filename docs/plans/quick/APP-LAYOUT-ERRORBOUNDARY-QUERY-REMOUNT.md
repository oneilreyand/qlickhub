# QUICK — APP-LAYOUT-ERRORBOUNDARY-QUERY-REMOUNT Mencegah Remount Halaman Saat Query URL Berubah

**Status:** Disetujui
**WRA:** 2/16 — satu lapisan frontend (0), dipakai di seluruh rute dalam `AppLayout` (2), tanpa API/kontrak/data/otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: pada `feature-page-signals.spec.ts:106` (CI run `50030944079`), setelah mengklik tombol `Lihat Bug` di `FeatureBugRail`, `FeatureDetailPage` kembali ke tab `task-summary`, `FeatureContextRail` kembali ke `Rilis & Gate`, dan seluruh API detail Feature dipanggil ulang dari awal.
- Bukti: trace Playwright run `50030944079` (`1-trace.network` memanggil ulang seluruh `/folders`, `/tasks/...`, `/bugs`, `/release-records` tepat saat URL berubah dari `?tahap=task` menjadi tanpa query) dan `apps/web/src/components/layout/AppLayout.tsx:133` (`<ErrorBoundary key={`${location.pathname}${location.search}`}>`).
- Penyebab: menyertakan `location.search` pada React `key` milik `ErrorBoundary` di `AppLayout` menyebabkan setiap perubahan query parameter (`?tahap=`, `?tab=`, atau penghapusan `?tahap=` saat membuka `Bug`/`Aktivitas`/`Jejak Delivery`) membongkar dan me-remount seluruh pohon halaman.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/ErrorBoundary.tsx` (tambah prop `resetKey?: string` untuk reset error aktif di `componentDidUpdate`)
  - `apps/web/src/components/layout/AppLayout.tsx` (ubah `key={location.pathname}` dan `resetKey={location.search}`)
  - `apps/web/src/components/ui/organisms/__tests__/ErrorBoundary.test.tsx`
  - `apps/web/src/components/layout/__tests__/AppLayout.test.tsx`
  - kartu ini (`docs/plans/quick/APP-LAYOUT-ERRORBOUNDARY-QUERY-REMOUNT.md`)
- Isi:
  - Menggunakan `key={location.pathname}` pada `ErrorBoundary` di `AppLayout` dan meneruskan `location.search` sebagai `resetKey`, sehingga pergantian query URL tidak me-remount halaman yang sehat tetapi tetap memulihkan `ErrorBoundary` bila terjadi error.
- Bukan scope: perubahan rute `App.tsx`, `FeatureDetailPage`, atau `BugExperiencePanel`.

Policy: `UI-001`, `UI-002`, `SDLC-002`, `AI-020`, `DOC-004`.

## Acceptance Criteria → bukti

| AC | Bukti (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1: Perubahan `searchParams` di rute yang sama tidak me-remount children `AppLayout`. | E2 | `AppLayout.test.tsx` |
| AC-2: `ErrorBoundary` tetap mereset state error ketika `resetKey` berubah tanpa me-remount children sehat. | E2 | `ErrorBoundary.test.tsx` |
| AC-3: `feature-page-signals.spec.ts` pada CI `e2e` lulus setelah klik `Lihat Bug`. | E4 | CI job `e2e` pada PR ini |
| AC-4: `theme:check`, `docs:check`, dan build `@qlick/web` lulus. | E2 | `npm run theme:check`, `npm run docs:check`, `npm --workspace @qlick/web run build` |

## Approval Window

- Task / baseline: APP-LAYOUT-ERRORBOUNDARY-QUERY-REMOUNT @ 6e42c9a0 (`origin/main`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → build → theme:check → docs:check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila `verify` atau `e2e` CI menunjukkan regresi baru.

**Disetujui:** Owner melalui chat, 2026-12-17 — "chek dan perbaiki sebelum lanjut" atas kegagalan `e2e` pada `main`.

## Hasil

- `npm --workspace @qlick/web run test -- --run src/components/ui/organisms/__tests__/ErrorBoundary.test.tsx src/components/layout/__tests__/AppLayout.test.tsx src/pages/__tests__/FeatureDetailPage.test.tsx` — exit 0 — **16/16 lulus** (3 file).
- `npm run theme:check` — exit 0 (`Theme coverage check passed.`).
- `npm run docs:check` — exit 0 (`12/12` pass).
- `npm --workspace @qlick/web run build` — exit 0 (`built in 3.65s`).
- PR dan tier: **Tier 1** (tidak menyentuh `quality/tier2-paths.txt`). Bukti E2E penuh dijalankan oleh CI `e2e` pada PR ini.
