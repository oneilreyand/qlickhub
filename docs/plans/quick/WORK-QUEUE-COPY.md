# QUICK — WORK-QUEUE-COPY Alasan antrean kerja dalam bahasa Indonesia tanpa kode mentah

**Status:** Selesai
**WRA:** 2/16 — satu lapisan backend (1), hanya teks alasan pada respons yang sudah ada (1); tanpa kontrak, data, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: kartu Tugas Saya menampilkan alasan campuran Inggris-Indonesia dengan nilai enum mentah, misalnya "berstatus in progress", "Bug dengan tingkat critical", dan "Persetujuan QA belum siap: scoped_result_missing, unverified_bug".
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) temuan bahasa campuran di antrean kerja. `apps/api/src/modules/workQueue/workQueueService.ts` membentuk `reason` dalam bahasa Inggris dengan `task.status`, `bug.severity`, `bug.status`, `deliveryArea`, dan `gate.failedGateCodes` apa adanya; web hanya menerjemahkan sebagian lewat regex `localizeReason` di `RoleAwareWorkQueuePanel.tsx`, sehingga nilai enum lolos ke layar.
- Penyebab: teks alasan dibentuk di server tanpa label, lalu ditambal di klien.

## Perubahan

- File/path: `apps/api/src/modules/workQueue/workQueueCopy.ts` (baru: label area, status Subtask, tingkat dan status Bug, keputusan persetujuan QA, dan kalimat untuk kode gate QA); `apps/api/src/modules/workQueue/workQueueService.ts` (semua `reason` yang masih Inggris atau memuat enum); test `__tests__/workQueueCopy.test.ts` (baru) dan `__tests__/workQueueApiIntegration.test.ts`; kartu ini.
- Isi: contoh hasil — "Subtask Backend ini ditugaskan kepada Anda dan belum dikerjakan.", "Bug tingkat kritis ditugaskan kepada Anda dan terbuka.", "Persetujuan QA belum siap: ada Test Case yang belum diuji dan ada Bug yang belum terverifikasi." Field terstruktur (`status`, `nextAction.code`, `blockers`) tetap memakai nilai mesin.
- Bukan scope: label status/tingkat/area di komponen web dan penghapusan `localizeReason` (UXP-4b READABLE-LABELS); `localizeReason` tidak lagi cocok dengan teks baru sehingga teks server tampil apa adanya.

Policy: `UI-001`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                            | Bukti (E-level) | Perintah / observasi                                       |
| ------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------- |
| AC-1: alasan antrean Developer/QA/PO berbahasa Indonesia dan memakai label, bukan nilai enum.                 | E2, E3          | `workQueueCopy.test.ts`; `workQueueApiIntegration.test.ts` |
| AC-2: alasan "Persetujuan QA belum siap" menyebut syarat yang belum terpenuhi dalam kalimat, tanpa kode gate. | E2              | `workQueueCopy.test.ts`                                    |
| AC-3: typecheck, lint, test integrasi antrean kerja, dan docs governance lulus tanpa melemahkan test lama.    | E2              | `tsc`, `eslint`, `node --test`, `docs:check`               |

## Approval Window

- Task / baseline: WORK-QUEUE-COPY @ 6e8b04de
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah kontrak, data, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-4a).

## Hasil

- `node --test dist/modules/workQueue/__tests__/workQueueCopy.test.js` — exit 0 — 2/2 lulus.
- `node --test dist/modules/workQueue/__tests__/workQueueApiIntegration.test.js` (PostgreSQL sekali pakai, tanpa mock) — exit 0 — 10/10 lulus, termasuk asersi baru alasan Subtask Backend dan Bug kritis.
- `tsc --noEmit` API — exit 0; `eslint apps/api/src/modules/workQueue` — 0 error.
- Suite web tidak dijalankan ulang: tidak ada file web yang berubah, dan tidak ada test web atau E2E yang memeriksa teks alasan dari server (fixture web memakai teks sendiri).
- PR dan tier: Tier 1.
- Gap: Tidak ada.
