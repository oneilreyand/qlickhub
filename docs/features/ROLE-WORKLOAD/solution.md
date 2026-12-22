# ROLE-WORKLOAD — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner
**Disetujui:** Owner melalui chat, 2026-12-22 — "ok setuju" atas rekomendasi W1–W7
**Problem:** [problem.md](problem.md)
**ADR:** [ADR-056](../../adr/ADR-056-ROLE-WORKLOAD.md)
**Applicable Policy IDs:** AI-006, SDLC-001, FLOW-011, FLOW-013

## 1. Kondisi sekarang

Satu fungsi (`computeDailyLoad`) menjumlahkan poin semua Subtask yang dijadwalkan pada suatu hari, apa pun
statusnya, dan dipakai Laporan Saya, Beban kerja, Ikhtisar, Laporan tim, dan kesehatan Feature.

## 2. Opsi

|                              | Opsi A: sisa kerjaan ÷ sisa kapasitas, tampilan per peran   | Opsi B: poin untuk semua jenis kerjaan                    | Opsi 0: tidak dikerjakan |
| ---------------------------- | ----------------------------------------------------------- | --------------------------------------------------------- | ------------------------ |
| Ringkasan                    | Persen untuk Developer dan QA, antrean terpisah untuk semua | Bug, review, dan keputusan diberi poin, lalu satu persen  | Biarkan seperti sekarang |
| Pro                          | Memakai data yang ada; tidak menyembunyikan tumpukan        | Satu angka per orang                                      | Tanpa biaya              |
| Kontra                       | Dua ukuran yang harus dijelaskan                            | Poinnya direka; memperbaiki bug terlihat sebagai prestasi | Kerjaan telat tetap 0%   |
| Lapisan terdampak (FE/BE/DB) | FE, BE                                                      | FE, BE, DB                                                | —                        |
| Data / migrasi               | Tidak ada                                                   | Kolom baru di bug dan review                              | —                        |
| Authorization                | Tetap                                                       | Tetap                                                     | —                        |
| Shared contract              | Bertambah beberapa field                                    | Bertambah banyak                                          | —                        |
| Estimasi WRA                 | 7/16 untuk P1                                               | 11/16                                                     | —                        |
| Risiko & rollback            | Angka semua orang berubah serentak; revert PR               | Revert PR dan migrasi                                     | Keputusan salah alamat   |

## 3. Rekomendasi

Opsi A.

## 4. Dampak policy

- [x] Mengubah policy → [ADR-056](../../adr/ADR-056-ROLE-WORKLOAD.md); `FLOW-011`, `FLOW-013`, dan Workflow diperbarui dalam PR yang sama

## 5. Keputusan

**Dipilih:** Opsi A — oleh Owner, 2026-12-22, chat.

| ID  | Keputusan                                                                                                                 | Phase |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----- |
| W1  | Minggu berjalan dibagi kapasitas dari hari ini sampai akhir minggu                                                        | P1    |
| W2  | Subtask telat dihitung poin penuh walau sedang dikerjakan                                                                 | P1    |
| W3  | Antrean lebih dari 2 hari kerja berarti "Perlu dibantu"; tanda 1 hari kerja di Tugas Saya QA tetap milik DELIVERY-FLOW A2 | P2    |
| W4  | Antrean PO dihitung per Workspace, bukan per orang                                                                        | P3    |
| W5  | Antrean Developer yang memicu "Perlu dibantu": bug Critical/Major dan Subtask yang dikembalikan                           | P2    |
| W6  | Minggu yang sudah lewat menampilkan rencana, dengan keterangan                                                            | P1    |
| W7  | Detail per orang memakai halaman sendiri                                                                                  | P2b   |

**Ditolak:** Opsi B (poinnya direka) dan Opsi 0 (tumpukan tetap tersembunyi).
