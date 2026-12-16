# QUICK — FEATURE-BUG-SIGNALS Jumlah Bug belum selesai di tahap Task halaman Feature

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (1), satu layar memakai data Bug yang sudah dimuat halaman (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: di tahap Task halaman Feature, PO tidak melihat berapa Bug yang masih terbuka atau yang kritis/tinggi tanpa membuka tab Bug lewat menu.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) UXP-6 bagian "jumlah Bug/Temuan Kritis terlihat di tahap Task", dipecah dari [FEATURE-PAGE-SIGNALS](FEATURE-PAGE-SIGNALS.md). `TaskDetailDrawer.tsx` sudah memuat Bug Feature (`loadBugs`, `bugInitialState`) tetapi hanya dipakai di tab Bug.
- Penyebab: rail tahap Task hanya menampilkan cakupan requirement.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/taskDetail/FeatureStagePanels.tsx` (`FeatureBugRail` baru); `organisms/TaskDetailDrawer.tsx`; `lib/utils/bugLabels.ts` (`summarizeFeatureBugs`); test `FeatureStagePanels.test.tsx`, `TaskDetailDrawer.test.tsx` (selektor menu "Bug" dipersempit ke nama persis karena kini ada tombol "Lihat Bug"); E2E `feature-page-signals.spec.ts`; kartu ini.
- Isi: kartu "Bug Feature" di rail tahap Task: "N Bug belum selesai" (status bukan terverifikasi dan bukan ditolak), "M kritis/tinggi — menahan rilis" bila ada, "Semua Bug sudah selesai." atau "Belum ada Bug.", dan tombol "Lihat Bug" yang membuka tab Bug. Tidak tampil bila Bug tidak boleh dibaca (403).
- Bukan scope: angka di Task Hub; perubahan gate rilis di server.

Policy: `UI-001`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                      | Bukti (E-level) | Perintah / observasi                                          |
| --------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------- |
| AC-1: tahap Task menampilkan jumlah Bug belum selesai dan yang kritis/tinggi.           | E2, E4          | `FeatureStagePanels.test.tsx`; `feature-page-signals.spec.ts` |
| AC-2: "Lihat Bug" membuka tab Bug Feature itu.                                          | E2, E4          | `FeatureStagePanels.test.tsx`; E2E                            |
| AC-3: typecheck, lint, suite web, dan docs governance lulus tanpa melemahkan test lama. | E2              | `tsc`, `eslint`, `vitest`, `docs:check`                       |

## Approval Window

- Task / baseline: FEATURE-BUG-SIGNALS @ 9c225be8
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-16 — "ok coba cek dan pastikan 2 point tersebut".

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.040 lulus, 0 gagal, 0 skip (180 file).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error.
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `feature-page-signals.spec.ts` — exit 0 — 4/4 lulus: Feature dengan satu Bug tinggi terbuka menampilkan "1 Bug belum selesai" dan "1 kritis/tinggi — menahan rilis"; "Lihat Bug" membuka daftar Bug.
- Cek visual: screenshot desktop 1280.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
