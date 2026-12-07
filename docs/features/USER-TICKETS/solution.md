# USER-TICKETS — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner
**Problem:** [problem.md](problem.md)
**ADR:** ADR 049 di [indeks ADR](../../adr/README.md) (Proposed — tiket, role `support`, data pelapor)
**Applicable Policy IDs:** AI-006, SDLC-001, AUTH-013, DOC-002

Opsi diturunkan dari program [BUG-INTAKE-SLA §4](../../plans/BUG_INTAKE_SLA_PROGRAM_PLAN.md); D2, D3, D5,
D6, D7 disetujui Owner 2026-12-01.

## 1. Kondisi sekarang

Tidak ada tiket. Bug adalah satu-satunya catatan masalah dan selalu teknis (Feature + Requirement).

## 2. Opsi

|                              | Opsi A: tiket entitas sendiri (dipilih)                                                                             | Opsi B: tiket = bug dengan `source = user_ticket`                                        | Opsi 0: tidak dikerjakan |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------ |
| Ringkasan                    | `support_tickets` menyimpan suara user, pelapor, status, jam masuk; banyak tiket menaut ke satu bug; role `support` | Tiket dicatat langsung sebagai bug                                                       | Biarkan seperti sekarang |
| Pro                          | Bug tetap teknis; duplikat terlacak; SLA dan data pelapor terpisah dari bug                                         | Tanpa tabel baru                                                                         | —                        |
| Kontra                       | Tabel dan role baru                                                                                                 | Bug memuat data pribadi; duplikat jadi bug ganda; tiket tanpa Feature tidak bisa dicatat | Masalah tetap            |
| Lapisan terdampak (FE/BE/DB) | DB, API, contracts, web                                                                                             | DB, API, web                                                                             | —                        |
| Data / migrasi               | Aditif: `support_tickets`, `ticket_events`, `ticket_bug_links`, enum role `support`                                 | Kolom pelapor di `bugs`                                                                  | —                        |
| Authorization                | Role `support` hanya tiket; kontak pelapor tidak terlihat Developer/PO                                              | Kontak ikut terbaca semua pembaca bug                                                    | —                        |
| Shared contract              | `ticket.ts` baru; `workspace.ts` role                                                                               | `bug.ts`                                                                                 | —                        |
| Estimasi WRA                 | 8/16 per phase (3 phase)                                                                                            | 9/16                                                                                     | —                        |
| Risiko & rollback            | Role baru menyentuh semua middleware role → test matriks per endpoint; rollback revert + down                       | Kebocoran data pribadi                                                                   | —                        |

## 3. Rekomendasi

Opsi A, dipecah TK-P1 (tiket + role `support` + form + daftar), TK-P2 (jadikan bug / gabung duplikat /
tutup), TK-P3 (riwayat dan catatan balasan).

## 4. Dampak policy

ADR sebelum implementasi (`DOC-002`): role `support` dan batasnya, model tiket, dan aturan data pelapor
(kontak hanya untuk support/QA/Owner/Admin). Bug dari tiket mengikuti ADR 048 (`source = user_ticket`).

## 5. Keputusan

**Dipilih:** Opsi A — oleh reyand (Owner), 2026-12-01, chat keputusan BUG-INTAKE-SLA G0/G1 "D1–D7 sesuai rekomendasi".
**Ditolak:** Opsi B (data pribadi di bug, duplikat ganda); Opsi 0 (masalah tetap).
