# QUICK — BERANDA-FOCUS Tugas Saya di atas lipatan, banner Beranda dihapus

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (1), satu layar (Beranda) dan penghapusan satu komponen dekoratif (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Beranda dibuka dengan carousel ilustrasi besar, sehingga pintasan Tugas Saya baru terlihat setelah menggulir jauh ke bawah, terutama di HP.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F10; `organisms/OverviewStoreDashboard.tsx` merender `OverviewBannerCarousel` tepat di bawah judul dan pintasan Tugas Saya di akhir halaman. Keputusan Owner D3 = (a) hapus banner.
- Penyebab: Beranda awalnya dirancang sebagai halaman sambutan; sejak UX-OWNER-NAV Beranda adalah dashboard kerja PO/Dev/QA.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/OverviewStoreDashboard.tsx`; `organisms/OverviewBannerCarousel.tsx` dan test-nya (dihapus, tidak dipakai di tempat lain); `organisms/__tests__/OverviewStoreDashboard.test.tsx` (ekspektasi banner diganti, mengikuti D3); E2E `beranda-focus.spec.ts` (baru); kartu ini.
- Isi: carousel dihapus; pintasan Tugas Saya (jumlah aktif dan ringkasan) dipindah ke bawah judul, di atas kartu KPI. Gambar ilustrasi lain (onboarding Workspace kosong) tidak berubah.
- Bukan scope: isi kartu KPI dan grafik.

Policy: `UI-001`, `UI-002`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                               | Bukti (E-level) | Perintah / observasi                                                |
| -------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------- |
| AC-1: Beranda tidak menampilkan carousel ilustrasi (D3).                         | E2, E4          | `OverviewStoreDashboard.test.tsx`; `beranda-focus.spec.ts`          |
| AC-2: pintasan Tugas Saya berada sebelum kartu KPI dan terlihat tanpa menggulir. | E2, E4          | `OverviewStoreDashboard.test.tsx`; E2E `toBeInViewport` 1280 dan HP |
| AC-3: typecheck, lint, suite web, dan docs governance lulus.                     | E2              | `tsc`, `eslint`, `vitest`, `docs:check`                             |

## Approval Window

- Task / baseline: BERANDA-FOCUS @ f067251d
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" (D3 = hapus banner) atas rencana UX-POLISH-AUDIT (UXP-8).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.030 lulus, 0 gagal, 0 skip (178 file; 3 test carousel ikut terhapus bersama komponennya).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error (1 peringatan `exhaustive-deps` sudah ada di `main`).
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `beranda-focus.spec.ts` — exit 0 — 2/2 lulus; pintasan Tugas Saya di dalam viewport tanpa menggulir.
- Cek visual: screenshot HP 390.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
