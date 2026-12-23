# SINGLE-TEST-CASE-SOURCE — Tahap 4: Build Phase 01 — Satu sumber Test Case

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-2.1, AC-2.2, AC-3.1, AC-3.2
**Applicable Policy IDs:** QA-001, QA-002, AI-013, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Task ID                          | SINGLE-TEST-CASE-SOURCE P1                                                                                               |
| Branch / baseline commit         | `fix/single-test-case-source` @ `23fe7e6c`                                                                               |
| File/path yang diizinkan         | [breakdown](../breakdown.md) §2, test terkait, dokumen Feature ini, dan dokumen yang menyebut endpoint/tool lama         |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR; tanpa merge dan tanpa migrasi Production oleh agent                             |
| Pemeriksaan yang akan dijalankan | typecheck, test kontrak, suite API di PostgreSQL bersih, suite web, validate, sdlc:check                                 |
| Risiko & recovery                | Agent yang memanggil tool lama mendapat galat tool tidak dikenal; recovery: revert commit, data tidak perlu dikembalikan |
| Masa berlaku                     | sampai PR dibuat                                                                                                         |
| Disetujui                        | Owner melalui chat, 2026-12-23 ("ok jalakan")                                                                            |

## 2. Log perubahan

| Task    | Ringkasan                                                                                |
| ------- | ---------------------------------------------------------------------------------------- |
| P1-BE-1 | Tiga route tulis dihapus; empat pembacaan memakai satu sumber `loadRequirementTestCases` |
| P1-BE-2 | Dua tool MCP dan skemanya dihapus; jumlah tool Owner 116, PO 89, QA 100                  |
| P1-BE-3 | Migrasi 112; seed lokal membuat draf, bukan status tanpa Run                             |
| P1-FE-1 | Matriks hanya-baca                                                                       |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Tidak ada.
