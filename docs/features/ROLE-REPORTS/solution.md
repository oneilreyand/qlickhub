# ROLE-REPORTS — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner
**Disetujui:** Owner melalui chat, 2026-12-22 — Opsi A dengan rekomendasi K1–K9
**Problem:** [problem.md](problem.md)
**ADR:** [ADR-055](../../adr/ADR-055-ROLE-REPORTS.md)
**Applicable Policy IDs:** AI-006, SDLC-001, FLOW-013

## 1. Kondisi sekarang

`GET /v1/me/work-report` mengembalikan daftar kerjaan dan enam kategori ketepatan yang sama untuk semua
peran ([FLOW-013](../../POLICY_REGISTRY.md), [ADR-044](../../adr/ADR-044-WORK-CALENDAR-EFFORT-AND-CAPACITY.md)).

## 2. Opsi

|                              | Opsi A: satu halaman, isi per peran               | Opsi B: halaman terpisah per peran       | Opsi 0: tidak dikerjakan |
| ---------------------------- | ------------------------------------------------- | ---------------------------------------- | ------------------------ |
| Ringkasan                    | `roleSections` di endpoint yang sama              | Tiga route dan tiga endpoint             | Biarkan seperti sekarang |
| Pro                          | Satu aturan, satu menu, orang dua peran terlayani | Tiap halaman bisa berkembang sendiri     | Tanpa biaya              |
| Kontra                       | Respons lebih besar                               | Aturan ketepatan terduplikasi, tiga menu | Angka tetap salah alamat |
| Lapisan terdampak (FE/BE/DB) | FE, BE                                            | FE, BE                                   | —                        |
| Data / migrasi               | Tidak ada                                         | Tidak ada                                | —                        |
| Authorization                | Tetap: data sendiri dan yang boleh dibaca         | Tiga endpoint baru yang harus dijaga     | —                        |
| Shared contract              | `myWorkReport.ts` bertambah                       | Tiga kontrak baru                        | —                        |
| Estimasi WRA                 | 8/16                                              | 11/16                                    | —                        |
| Risiko & rollback            | Revert PR; tanpa migrasi                          | Revert PR                                | Keputusan salah alamat   |

## 3. Rekomendasi

Opsi A. Aturan ketepatan tetap satu, dan orang yang punya dua peran mendapat tab.

## 4. Dampak policy

- [x] Mengubah policy → [ADR-055](../../adr/ADR-055-ROLE-REPORTS.md); `FLOW-013` dan Workflow "Laporan Saya" diperbarui dalam PR yang sama

## 5. Keputusan

**Dipilih:** Opsi A — oleh Owner, 2026-12-22, chat.

| ID  | Keputusan                                                                                                                | Status di P1                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| K1  | Ketepatan Developer dinilai dari kirim terakhir ke QA                                                                    | Dibangun                                                                                                                         |
| K2  | Subtask Developer yang sedang direview masuk "Menunggu orang lain", bukan Telat                                          | Dibangun                                                                                                                         |
| K3  | QA yang menunggu Subtask Developer tidak dihitung telat                                                                  | Dibangun                                                                                                                         |
| K4  | Laporan Support menunggu angka SLA                                                                                       | Ditunda                                                                                                                          |
| K5  | Kartu review tambahan di Tugas Saya QA                                                                                   | Dibatalkan: QA mereview dari Subtask QA miliknya, dan kartu yang ada sudah membuka halaman itu                                   |
| K6  | QA hanya melihat Feature tempat ia memegang Subtask QA                                                                   | Dibangun                                                                                                                         |
| K7  | Susunan halaman per peran mengikuti [gambar](design/README.md)                                                           | Dibangun                                                                                                                         |
| K8  | QA selesai telat karena Developer telat tetap "Selesai telat", dengan alasan                                             | Dibangun di data (`developer_ready_after_due`); belum tampil di layar karena gambar QA tidak memuat daftar kerjaan selesai telat |
| K9  | Owner/Admin: menu Laporan Saya hanya bila punya Subtask sendiri atau peran lain; "Perlu tindakanmu" pindah ke Leader Hub | P2                                                                                                                               |

**Ditolak:** Opsi B (aturan terduplikasi) dan Opsi 0 (angka tetap salah alamat).
