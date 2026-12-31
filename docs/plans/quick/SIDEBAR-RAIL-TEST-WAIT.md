# QUICK — SIDEBAR-RAIL-TEST-WAIT Tes sidebar menunggu halaman selesai dimuat

**Status:** Disetujui
**WRA:** 1/16 — hanya satu berkas test E2E (1); tanpa kode aplikasi, data, kontrak, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: job `e2e` merah di PR #303 dan di `main` sesudahnya.
- Bukti: CI `main` @ 081a8ca4, `sidebar-rail.spec.ts:62` — `TypeError: Cannot read properties of null (reading 'getBoundingClientRect')`. Terulang lokal pada commit yang sama: 1 gagal dari 4 kali.
- Penyebab: test mengukur `main` dan sidebar saat halaman masih dimuat. Galat di dalam `expect.poll` langsung menggagalkan test, bukan ditunggu.

## Perubahan

- File/path: `apps/web/e2e/specs/sidebar-rail.spec.ts`; kartu ini.
- Isi: pengukuran mengembalikan `null` selama elemennya belum ada, sehingga `expect.poll` terus menunggu. Nilai yang diharapkan (56 dan 240 px) dan batas tunggunya tidak berubah.
- Bukan scope: kode aplikasi.

Policy: `TEST-001`.

## Acceptance Criteria → bukti

| AC                                                      | Bukti (E-level) | Perintah / observasi                                      |
| ------------------------------------------------------- | --------------- | --------------------------------------------------------- |
| AC-1: Test menunggu halaman dan tetap memeriksa ukuran. | E4              | `sidebar-rail.spec.ts` diulang 10 kali di desktop, lulus. |

## Approval Window

- Task / baseline: SIDEBAR-RAIL-TEST-WAIT @ 081a8ca4
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push → PR draf; merge menunggu Owner
- Masa berlaku dan stop condition: berhenti bila perlu mengubah kode aplikasi atau nilai yang diharapkan.

**Disetujui:** Owner melalui chat, 2026-12-31 — "ok jalankan", menjawab usulan push dan PR draf tanpa merge.

## Hasil

- `npm --prefix apps/web run test:e2e -- specs/sidebar-rail.spec.ts --project=desktop-chromium --repeat-each=5`, dua kali — exit 0 — 10 lulus, 0 gagal.
- PR dan tier: Tier 1.
- Gap: di CI yang sama, `workspace-permanent-delete.spec.ts:126` (ponsel) gagal sekali karena batas tunggu; lulus 4 dari 4 saat diulang lokal dan tidak diubah di sini.
