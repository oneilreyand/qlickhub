# QUICK — QA-REMIND-PO Tombol Ingatkan PO di halaman kerja QA

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (1), menyambungkan endpoint yang sudah ada dan teruji (1); tanpa data, kontrak, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: QA yang menunggu Brief Produk disetujui tidak punya cara mengingatkan PO dari aplikasi.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F4. `POST /workspaces/:ws/features/:featureTaskId/remind-po` ada dan teruji (`qaDeskBackendB1Integration.test.ts`), tetapi tidak dipanggil di `apps/web/src`; ini REQ-6 / AC-6.1 [QA-DESK-SIMPLIFY](../../features/QA-DESK-SIMPLIFY/product.md) yang belum punya UI. Selain itu, `apiClient.ts` memperlakukan setiap 429 sebagai batas laju global (hitung mundur di pojok layar), padahal 429 dari endpoint ini adalah batas bisnis 1× per 24 jam dengan pesan Indonesia dari API.
- Penyebab: UI REQ-6 tidak dikerjakan saat QA-DESK-SIMPLIFY.

## Perubahan

- File/path: `apps/web/src/components/ui/molecules/RemindPoBanner.tsx` (baru) dan test-nya; `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx` (slot `readinessNotice`); `apps/web/src/pages/QaSubtaskWorkSection.tsx`; `apps/web/src/lib/api/testManagementService.ts` (`remindPo`); `apps/web/src/lib/api/apiClient.ts` dan test baru `lib/api/__tests__/businessLimit.test.ts`; `apps/web/e2e/specs/qa-remind-po.spec.ts` (baru); kartu ini.
- Isi:
  - Halaman kerja QA (QA yang ditugaskan) menampilkan "Brief Produk belum disetujui" bila ringkasan alur QA memuat blocker `feature_baseline_missing`, dengan tombol "Ingatkan PO". Setelah terkirim tombol terkunci; bila sudah diingatkan hari itu, pesan API tampil di kotak yang sama.
  - 429 dengan kode `TOO_MANY_REQUESTS` (batas bisnis) memakai pesan API dan tidak memicu hitung mundur global; 429 `RATE_LIMITED` tetap seperti sebelumnya.
- Bukan scope: endpoint dan aturan 24 jam (sudah ada), penerima notifikasi (PO, atau Owner/Admin bila tidak ada PO — perilaku backend yang ada).

Policy: `UI-001`, `UI-002`, `QA-001`, `FLOW-005`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                         | Bukti (E-level) | Perintah / observasi                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------- |
| AC-1: QA yang ditugaskan pada Feature tanpa baseline melihat "Brief Produk belum disetujui" dan bisa mengingatkan PO; aktivitas `feature_po_reminded` tersimpan satu kali. | E2, E4          | `RemindPoBanner.test.tsx`; `qa-remind-po.spec.ts` (PostgreSQL) |
| AC-2: Pengingat kedua dalam 24 jam menampilkan pesan API di kotak itu, tanpa hitung mundur "Batas permintaan", dan tidak menambah aktivitas.                               | E2, E4          | `businessLimit.test.ts`; `qa-remind-po.spec.ts`                |
| AC-3: Typecheck, lint, docs governance, dan suite web lulus.                                                                                                               | E2              | `tsc`, `eslint`, `npm run docs:check`, `npx vitest run`        |

## Approval Window

- Task / baseline: QA-REMIND-PO @ 50521ac4
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-3).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.020 lulus, 0 gagal, 0 skip (termasuk `RemindPoBanner.test` 2, `businessLimit.test` 2, `QaSubtaskWorkPage.test` dan `QaSubtaskWorkView.test` tetap lulus).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error; `npm run docs:check` — lulus.
- E2E Playwright `qa-remind-po.spec.ts` (PostgreSQL 16 sekali pakai, desktop + iPhone 13) — exit 0 — 2/2 lulus: pengingat pertama tersimpan (`feature_po_reminded` = 1), tombol terkunci; setelah muat ulang, pengingat kedua menampilkan pesan API "sudah dikirim dalam 24 jam terakhir", tanpa hitung mundur "Batas permintaan", aktivitas tetap 1.
- Cek visual: screenshot desktop 1280 dan HP 390.
- PR dan tier: Tier 1; berbasis branch `docs/ux-polish-audit-plan`. `apiClient.ts` juga diubah UXP-2 di bagian lain file; gabungan kedua branch perlu dicek saat merge kedua.
- Gap: Tidak ada.
