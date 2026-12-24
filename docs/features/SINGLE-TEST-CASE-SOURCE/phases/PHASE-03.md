# SINGLE-TEST-CASE-SOURCE — Tahap 4: Build Phase 03 — Impor hanya untuk QA

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-5.1, AC-5.2, AC-5.3, AC-5.4
**Applicable Policy IDs:** QA-001, AUTH-002, DATA-001, TEST-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Task ID                          | SINGLE-TEST-CASE-SOURCE P3 (REMAINING-WORK 1.1)                                                                   |
| Branch / baseline commit         | `feat/test-case-import-qa-only` @ `29533e66`                                                                      |
| File/path yang diizinkan         | [breakdown](../breakdown.md) §2 Phase 3, test terkait, ADR-058, SSoT `QA-001`, dan dokumen terkait                |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR; tanpa merge oleh agent                                                   |
| Pemeriksaan yang akan dijalankan | typecheck, integration test PostgreSQL, vitest, E2E QA, validate, sdlc:check                                      |
| Risiko & recovery                | Klien MCP yang mengharapkan Test Case langsung aktif menerima draf; recovery: revert commit, tanpa perubahan data |
| Masa berlaku                     | sampai PR dibuat                                                                                                  |
| Disetujui                        | Owner: impor hanya QA (chat 2026-12-23, "ok jalakan"); scope butir 1.1 lewat merge PR #289, 2026-12-23 23:01 WIB  |

## 2. Log perubahan

| Task    | Ringkasan                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------------- |
| P3-BE-1 | Route dan service impor hanya menerima QA; riwayat impor dan laporan galat tetap terbaca Planner      |
| P3-BE-2 | Pembuatan langsung aktif dihapus dari form, impor, API, dan MCP                                       |
| P3-BE-3 | `applyTestCaseUpdate` dipisahkan dari `updateTestCase` dan dipakai impor per baris di dalam savepoint |
| P3-FE-1 | QA bisa memilih perbarui; wizard menjelaskan draf, uji ulang, dan sel kosong                          |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md) §5.

## 4. Deviasi

Test menemukan cacat lama di luar scope: mengarsipkan Test Case aktif ditolak constraint
`ck_test_case_versions_publication`, karena revisi arsip masih menyimpan penerbit. Kode itu tidak diubah
phase ini. Perbaikannya masuk REMAINING-WORK 1.3.
