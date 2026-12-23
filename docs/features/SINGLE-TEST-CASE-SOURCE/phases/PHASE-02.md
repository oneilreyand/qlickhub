# SINGLE-TEST-CASE-SOURCE — Tahap 4: Build Phase 02 — Draf dapat dilengkapi

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-4.1, AC-4.2, AC-4.3, AC-4.4
**Applicable Policy IDs:** QA-001, AUTH-002, UI-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Task ID                          | SINGLE-TEST-CASE-SOURCE P2                                                                             |
| Branch / baseline commit         | `fix/draft-test-case-completion` @ `50b7eb1c`                                                          |
| File/path yang diizinkan         | [breakdown](../breakdown.md) §2 Phase 2, test terkait, ADR-057, SSoT `QA-001`, dan dokumen Feature ini |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR; tanpa merge oleh agent                                        |
| Pemeriksaan yang akan dijalankan | typecheck, integration test PostgreSQL, vitest, E2E QA, validate, sdlc:check                           |
| Risiko & recovery                | Agent yang mengaktifkan draf tanpa AC mendapat 422 dengan penjelasan; recovery: revert commit          |
| Masa berlaku                     | sampai PR dibuat                                                                                       |
| Disetujui                        | Owner melalui chat, 2026-12-23 ("boleh")                                                               |

## 2. Log perubahan

| Task    | Ringkasan                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------- |
| P2-BE-1 | `updateTestCase` memeriksa pemetaan revisi terbaru sebelum aktivasi, untuk semua peran                   |
| P2-FE-1 | Pilihan AC dan catatan pada draf memakai implementasi PR #285; phase ini menambah catatan di halaman uji |
| P2-FE-2 | Tombol terkunci memakai implementasi PR #285; phase ini menambah kerangka memuat                         |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

PR #285 (TEST-CASE-DRAFT-AC) memperbaiki sisi web yang sama secara paralel. Branch ini digabung di atasnya
supaya hanya ada satu implementasi web.

Pembuatan langsung aktif dan impor dalam scope QA belum tercakup; dicatat di ADR-057.
