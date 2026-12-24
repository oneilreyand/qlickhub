# BUG-VERIFY-WITH-EVIDENCE — Tahap 4: Build Phase 01 — Catatan verifikasi di server

**Status:** Menunggu persetujuan
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2, AC-3.1, AC-3.2, AC-4.1, AC-4.2, AC-5.1, AC-5.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, QA-008, DATA-007, TEST-001

## 1. Approval Window

| Item                             | Isi                                                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Task ID                          | BUG-VERIFY-WITH-EVIDENCE P1                                                                                      |
| Branch / baseline commit         | `feat/bug-verify-with-evidence-p1` dari `origin/main` setelah PR rencana ini di-merge                            |
| File/path yang diizinkan         | Path di [breakdown.md](../breakdown.md) Phase 1, test terkait, folder Feature ini, dan `TODO.md`                 |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2); tanpa merge dan tanpa auto-merge oleh agent                    |
| Pemeriksaan yang akan dijalankan | Migrasi bersih naik dan mundur, integration test API di PostgreSQL 16 sekali pakai, `npm run validate`, CI penuh |
| Risiko & recovery                | Migrasi aditif. Sebelum ada catatan verifikasi, revert PR dan migrasi mundur aman; setelah itu perbaiki maju     |
| Masa berlaku                     | Sampai PR P1 dibuat                                                                                              |
| Disetujui                        | Menunggu merge PR rencana ini oleh Owner                                                                         |

## 2. Log perubahan

Belum mulai.

## 3. Pemeriksaan yang dijalankan

Belum mulai.

## 4. Deviasi dari rencana

Belum ada.

## 5. Hasil

Belum mulai.
