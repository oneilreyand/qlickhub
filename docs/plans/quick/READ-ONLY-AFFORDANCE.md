# QUICK — READ-ONLY-AFFORDANCE Aksi lihat untuk peran baca saja dan cek mandiri terkunci saat review

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), dua layar (halaman Feature dan halaman kerja Subtask) (1), mengubah label yang diuji test lama (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Developer dan QA melihat tombol "Edit", "Edit detail", dan "Kelola" di halaman Feature seolah bisa mengubah, lalu baru tahu baca saja setelah diklik. Developer pemilik subtask masih bisa mencentang "Selesai jika" setelah subtask dikirim ke QA.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F14 (dikonfirmasi UXP-0). `taskDetail/FeatureStagePanels.tsx` merender "Edit" (Brief), "Kelola" (Requirement, Subtask), dan "Edit detail" tanpa memeriksa peran; `pages/SubtaskWorkPage.tsx` `canCheckCriteria` tidak memeriksa status subtask.
- Penyebab: label aksi tidak mengikuti `canPlan`; status `in_review` tidak ikut menentukan apakah cek mandiri boleh diubah.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/taskDetail/FeatureStagePanels.tsx` (prop `canEdit` pada `FeaturePrdSummary` dan `FeatureTaskRail`, `canEditDetails` pada `FeatureTaskSummary`); `organisms/TaskDetailDrawer.tsx` (meneruskan `canPlan`); `organisms/myTasks/SubtaskWorkView.tsx` (`criteriaLockedReason`); `pages/SubtaskWorkPage.tsx`; test `FeatureStagePanels.test.tsx`, `SubtaskWorkView.test.tsx`, `SubtaskWorkPage.test.tsx`; E2E `read-only-affordance.spec.ts` (baru); kartu ini.
- Isi:
  - Peran baca saja (Developer, QA) melihat "Lihat" untuk Brief dan Requirement, "Lihat detail" dan "Lihat semua" untuk Task/Subtask; teks rail tidak lagi mengarahkan ke "Kelola". Owner/Admin/PO tetap melihat "Edit", "Edit detail", dan "Kelola". Tujuan klik sama; layar tujuan tetap menegakkan izinnya sendiri.
  - Checkbox "Selesai jika" terkunci saat subtask `in_review`, `done`, atau `canceled`, dengan alasan "Terkunci selama review QA." atau "Terkunci karena subtask sudah ditutup."
- Bukan scope: perubahan izin server (endpoint cek mandiri tetap seperti sebelumnya; ini perbaikan tampilan, bukan otorisasi); halaman Subtask sebagai konteks Feature (`canEditDetails` tetap benar untuk subtask).

Policy: `UI-001`, `UI-002`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                             | Bukti (E-level) | Perintah / observasi                                                        |
| -------------------------------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------- |
| AC-1: Developer/QA di halaman Feature tidak melihat "Edit", "Edit detail", atau "Kelola"; PO tetap melihatnya. | E2, E4          | `FeatureStagePanels.test.tsx`; `read-only-affordance.spec.ts` (PostgreSQL)  |
| AC-2: cek mandiri terkunci dengan alasan saat subtask dalam review QA, termasuk untuk Developer pemiliknya.    | E2              | `SubtaskWorkView.test.tsx`; `SubtaskWorkPage.test.tsx`                      |
| AC-3: typecheck, lint, suite web, E2E revisi subtask lama, dan docs governance lulus.                          | E2, E4          | `tsc`, `eslint`, `vitest`, `subtask-revision-context.spec.ts`, `docs:check` |

## Approval Window

- Task / baseline: READ-ONLY-AFFORDANCE @ 6e8b04de
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-5).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.020 lulus, 0 gagal, 0 skip (176 file).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error.
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `read-only-affordance.spec.ts` dan `subtask-revision-context.spec.ts` — exit 0 — 4/4 lulus: Developer melihat "Lihat detail", "Lihat semua", dan "Lihat"; tidak ada "Edit detail" atau "Kelola"; PO tetap melihat "Edit detail" dan "Kelola".
- PR dan tier: Tier 1; independen dari UXP-4a/4b.
- Gap: Tidak ada.
