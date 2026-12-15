# QUICK — FEATURE-PAGE-SIGNALS Status subtask, Brief draf di stepper, dan sinyal rilis sesuai tahap

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), tiga layar (ringkasan Task Feature, stepper Feature, daftar Task Hub) (1), mengubah perilaku tampilan yang diuji (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: PO harus membuka subtask satu per satu untuk tahu statusnya; stepper mencentang PRD walau Brief masih Draft; pill "Rilis terblokir" muncul di Task Hub untuk Feature yang masih di tahap Plan.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F7, F8, F9. `taskDetail/FeatureStagePanels.tsx` baris daftar "Subtask (n)" tanpa status; `molecules/FeatureStageStepper.tsx` menandai tahap selesai hanya dari posisi tahap, tanpa status Brief; `organisms/TaskCollection.tsx` merender `ReleaseReadinessSignal` tanpa memeriksa `featureStage`.
- Penyebab: sinyal tersedia di data halaman (status subtask, `productBrief.document.status`, `task.featureStage`) tetapi tidak dipakai di komponen tersebut.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/taskDetail/FeatureStagePanels.tsx`; `molecules/FeatureStageStepper.tsx` (prop `pendingStages`); `organisms/TaskDetailDrawer.tsx`; `organisms/TaskCollection.tsx`; `lib/utils/featureStages.ts` (`isReleaseRelevantStage`, `briefStatusNote`); test `featureStages.test.ts`, `FeatureStageStepper.test.tsx`, `FeatureStagePanels.test.tsx`, `TaskCollection.test.tsx`; E2E `feature-page-signals.spec.ts` (baru); kartu ini.
- Isi:
  - Tiap baris subtask di ringkasan Task menampilkan `TaskStatusBadge` (F7).
  - Selama Brief Draft atau menunggu persetujuan, tahap PRD tidak dicentang dan ringkasannya diawali "Brief masih Draft" atau "Brief menunggu persetujuan"; ringkasan Apply yang sudah diterapkan juga membawa catatan itu (F8).
  - Pill kesiapan rilis di Task Hub (kartu HP dan tabel desktop) tidak tampil untuk Feature di tahap Plan atau PRD; Feature lama tanpa tahap tetap seperti sebelumnya (F9).
- Bukan scope: jumlah Bug/Temuan Kritis di tahap Task. Data Bug per Feature belum ada di jejak delivery halaman ini; dipecah ke kartu terpisah agar kartu ini tetap ≤ 4/16.

Policy: `UI-001`, `UI-002`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                     | Bukti (E-level) | Perintah / observasi                                                       |
| -------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------- |
| AC-1: status tiap subtask terlihat di ringkasan Task Feature (F7).                     | E2, E4          | `FeatureStagePanels.test.tsx`; `feature-page-signals.spec.ts` (PostgreSQL) |
| AC-2: PRD tidak dicentang dan menyebut status Brief selama Brief belum disetujui (F8). | E2, E4          | `FeatureStageStepper.test.tsx`; `featureStages.test.ts`; E2E               |
| AC-3: pill kesiapan rilis tidak tampil untuk Feature tahap Plan/PRD (F9).              | E2              | `TaskCollection.test.tsx`; `featureStages.test.ts`                         |
| AC-4: typecheck, lint, suite web, E2E halaman Feature lain, dan docs governance lulus. | E2, E4          | `tsc`, `eslint`, `vitest`, `read-only-affordance.spec.ts`, `docs:check`    |

## Approval Window

- Task / baseline: FEATURE-PAGE-SIGNALS @ 6bed82ce
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-6).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.033 lulus, 0 gagal, 0 skip (179 file).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error.
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `feature-page-signals.spec.ts` dan `read-only-affordance.spec.ts` — exit 0 — 4/4 lulus: baris subtask "Dalam Review", kartu PRD bernomor 2 (tanpa centang) dengan "Brief masih Draft" terbaca di awal ringkasan.
- Cek visual: screenshot desktop 1280 dan HP; versi pertama memotong catatan Brief di akhir ringkasan, lalu catatan dipindah ke awal.
- PR dan tier: Tier 1.
- Gap: jumlah Bug/Temuan Kritis di tahap Task belum dikerjakan (lihat Bukan scope).
