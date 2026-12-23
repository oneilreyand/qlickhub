# BUG-VERIFY-WITH-EVIDENCE — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Menunggu persetujuan
**Gerbang:** G1 — disetujui oleh Owner saat PR rencana ini di-merge
**Problem:** [problem.md](problem.md)
**ADR:** [ADR-059](../../adr/ADR-059-BUG-VERIFICATION-WITHOUT-TEST-RESULT.md)
**Applicable Policy IDs:** AI-006, SDLC-001, QA-007, QA-008, QA-012

## 1. Kondisi sekarang

Satu-satunya jalan ke `verified` adalah Retest Attempt yang menunjuk Test Result baru dari Test Run asal
(`createRetestRun` lalu `applyRetestAttempt` di `bugRetest.ts`). Gate rilis juga mewajibkan setiap bug
`verified` punya Retest Attempt (`qaEvidenceCompletionGate.ts`).

## 2. Opsi

|                              | A. Verifikasi dengan bukti (rekomendasi)                                                 | B. Wajib memilih Test Case, lalu retest biasa                                                                 | Opsi 0: tidak dikerjakan |
| ---------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Ringkasan                    | QA mencatat hasil dan bukti langsung pada bug; Retest Attempt menunjuk catatan itu       | QA menunjuk Test Case, sistem membuat Test Run retest                                                         | Bug tetap macet          |
| Pro                          | Berlaku untuk semua sumber, termasuk "Perbaikan production". Siklus uji tidak tersentuh  | Tanpa tabel baru; setiap perbaikan punya Test Case                                                            | Tidak ada biaya          |
| Kontra                       | Tabel baru; perbaikan tidak otomatis punya Test Case                                     | Tidak jalan di "Perbaikan production": tidak ada QA Subtask, baseline, atau siklus. Siklus aktif ikut diganti | Rilis dan tiket tertahan |
| Lapisan terdampak (FE/BE/DB) | FE, BE, DB                                                                               | FE, BE                                                                                                        | —                        |
| Data / migrasi               | Aditif: satu tabel; `test_result_id` menjadi opsional dengan CHECK                       | Tidak ada                                                                                                     | —                        |
| Authorization                | Hanya QA; lihat [authorization.md](authorization.md)                                     | Tidak berubah                                                                                                 | —                        |
| Shared contract              | Endpoint baru; `BugRetestAttempt` punya `testResultId` atau `verificationId`             | Input retest bertambah                                                                                        | —                        |
| Estimasi WRA                 | P1 8/16, P2 7/16, P3 3/16                                                                | 7/16                                                                                                          | —                        |
| Risiko & rollback            | Migrasi mundur hanya aman selama belum ada catatan verifikasi; setelah itu perbaiki maju | Revert PR                                                                                                     | —                        |

## 3. Rekomendasi

Opsi A. Hanya opsi ini yang membuka keempat sumber bug. Untuk bug production dan tiket, kebutuhan Test
Case sudah dijaga aturan tindak lanjut (`QA-012`).

## 4. Dampak policy

- [x] Mengubah policy → ADR-059 dibuat sebelum tahap 2; `QA-008` dan `QA-012` di Policy Registry serta
      Workflow §6 diperbarui di PR yang sama (`DOC-002`)

## 5. Keputusan

**Dipilih:** menunggu Owner. Usulan: opsi A. Owner meminta pekerjaan dilanjutkan lewat chat, 2026-12-24 01:10 WIB
("kamu saja yang kerjakan semuanya bisa?"); persetujuan isi dokumen ini adalah merge PR-nya.
