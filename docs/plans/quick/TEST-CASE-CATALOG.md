# QUICK — TEST-CASE-CATALOG Katalog Test Case dan kewajiban mengisinya

**Status:** Disetujui
**WRA:** 3/16 — governance dokumen dan CI (2), dua berkas test API (1); tanpa kode aplikasi, data, kontrak, migrasi, atau otorisasi.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: perbaikan yang sudah dirilis tidak punya Test Case untuk dijalankan QA.
- Bukti: 1 Januari 2027, REQ-010, REQ-011, dan REQ-015 di Production tidak punya Test Case aktif, padahal PR #294, #296, #302, dan #305 mengubah perilakunya.
- Penyebab: SDLC tidak menanyakan Test Case. Dua perilaku (RFA-055, dan mengganti pelaksana setelah dibuka kembali) juga belum punya test otomatis.

## Perubahan

- File/path: `docs/test-cases/`, `scripts/checkTestCases.mjs` dan testnya, `scripts/checkSdlc.mjs` dan testnya, `package.json`, template Quick Card dan `testing.md`, ADR-064, `TEST-002`, Agent Guidelines §2B, Knowledge Map, `taskRelationApiIntegration.test.ts`, `workMutationRolesIntegration.test.ts`.
- Bukan scope: kode aplikasi, impor ke Production, Test Case untuk fitur di luar empat PR itu.

## Acceptance Criteria → bukti

| AC                                                                          | Bukti (E-level) | Perintah / observasi                          |
| --------------------------------------------------------------------------- | --------------- | --------------------------------------------- |
| AC-1: Setiap perbaikan audit yang sudah dirilis punya Test Case di katalog. | E1              | 27 temuan dicocokkan dengan ID; 46 Test Case  |
| AC-2: PR yang mengubah kode aplikasi tanpa jawaban Test Case ditolak.       | E2              | `checkSdlc.test.mjs`                          |
| AC-3: Test Case otomatis yang tesnya hilang atau berganti nama ditolak.     | E2              | `checkTestCases.test.mjs`                     |
| AC-4: Hasil ekspor diterima wizard impor.                                   | E3              | impor dari empat Subtask QA di PostgreSQL uji |
| AC-5: Riwayat relasi tidak membawa ID atau judul tugas tertutup.            | E3              | `taskRelationApiIntegration.test.ts`          |

**Test Case:** AKS-22, KRJ-07

## Approval Window

- Task / baseline: TEST-CASE-CATALOG @ `9dea2adf`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push → PR draf; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR di-merge; berhenti bila perlu mengubah kode aplikasi

**Disetujui:** Owner melalui chat, 2027-01-01 — "setuju", menjawab aturan wajib Test Case, push, dan PR draf tanpa merge.

## Hasil

- `npm run validate` — exit 0; `tc:check` 46 Test Case (21 manual, 25 otomatis).
- `taskRelationApiIntegration.test.ts` — 4 lulus; test RFA-055 gagal ketika penyaringnya dilepas sementara.
- `workMutationRolesIntegration.test.ts` — 17 lulus.
- Impor hasil ekspor dari empat Subtask QA di PostgreSQL uji — 46 draf dibuat; impor ulang melewati semuanya.
- PR dan tier: Tier 2 (policy dan ADR), menunggu label `owner-approved`.
- Gap: suite API penuh dan E2E dijalankan CI; katalog belum diimpor ke Production; 21 Test Case manual belum dijalankan; belum ada verifikasi independen.
