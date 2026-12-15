# QUICK — CONFLICT-MESSAGES Pesan 409 yang jelas dan isian form tetap saat simpan gagal

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), tabel terjemahan 41 pesan konflik (1), perilaku muat ulang halaman run berubah (1); tanpa data, kontrak, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: saat API menolak dengan 409, QA dan Developer hanya melihat "data terkait telah berubah atau masih digunakan", dan isian hasil uji yang sudah diketik QA hilang.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F3. `lib/api/apiClient.ts` mengganti semua `CONFLICT` yang tidak dipetakan dengan pesan generik; `pages/TestCaseRunPage.tsx` memanggil `reload()` setelah simpan gagal dan merender kerangka loading selama memuat, sehingga `TestCaseRunView` dilepas dan state form hilang. Halaman Bug tidak terdampak (reload tidak memunculkan kerangka loading).
- Penyebab: pesan konflik backend (bahasa Inggris) hanya sebagian dipetakan; kerangka loading dipakai juga untuk muat ulang.

## Perubahan

- File/path: `apps/web/src/lib/api/conflictMessages.ts` (baru) dan test-nya `lib/api/__tests__/conflictMessages.test.ts`; `apps/web/src/lib/api/apiClient.ts`; `apps/web/src/pages/TestCaseRunPage.tsx`; `apps/web/e2e/specs/qa-run-conflict-message.spec.ts` (baru); kartu ini.
- Isi:
  - 41 pesan `CONFLICT` dari alur Test Case, siklus uji, run/hasil, perbaikan dan retest Bug, Persetujuan QA, dan Keputusan Rilis diterjemahkan menjadi kalimat Indonesia berisi sebab dan langkah berikutnya, tanpa kode gate. Pesan yang tidak dikenal tetap memakai teks generik.
  - Halaman run Test Case hanya menampilkan kerangka loading saat pertama memuat Test Case itu; muat ulang setelah simpan gagal tidak lagi menghapus isian.
- Bukan scope: pesan backend itu sendiri, modul lain di luar alur QA/Bug/rilis, halaman Bug (tidak terdampak).

Policy: `UI-001`, `UI-002`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                                  | Bukti (E-level) | Perintah / observasi                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| AC-1: 409 yang dikenal tampil sebagai kalimat Indonesia berisi sebab dan langkah, tanpa kode gate; 409 tidak dikenal tetap generik. | E2, E4          | `conflictMessages.test.ts`; `qa-run-conflict-message.spec.ts`                                                            |
| AC-2: Saat simpan hasil uji ditolak 409 sungguhan dari API, isian Hasil aktual tetap ada.                                           | E4              | `qa-run-conflict-message.spec.ts` (PostgreSQL; siklus uji ditutup sebelum simpan); kontrol negatif terhadap `main` gagal |
| AC-3: Typecheck, lint, docs governance, dan suite web lulus.                                                                        | E2              | `tsc`, `eslint`, `npm run docs:check`, `npx vitest run`                                                                  |

## Approval Window

- Task / baseline: CONFLICT-MESSAGES @ 50521ac4
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-2).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.020 lulus, 0 gagal, 0 skip (termasuk `conflictMessages.test` 4).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error; `npm run docs:check` — lulus.
- E2E Playwright `qa-run-conflict-message.spec.ts` (PostgreSQL 16 sekali pakai, desktop + iPhone 13) — exit 0 — 2/2 lulus: QA mengisi hasil Gagal + bukti, siklus uji ditutup di database, simpan ditolak 409 sungguhan, pesan "Belum ada siklus uji yang berjalan…" tampil dan isian Hasil aktual tetap.
- Kontrol negatif: spec yang sama terhadap `apiClient.ts` dan `TestCaseRunPage.tsx` dari `main` — gagal (pesan generik), sesuai harapan.
- PR dan tier: Tier 1; berbasis branch `docs/ux-polish-audit-plan`.
- Gap: Tidak ada.
