# BUG-SOURCES — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner
**Problem:** [problem.md](problem.md)
**ADR:** [ADR 048](../../adr/ADR-048-BUG-SOURCES-AND-TRIAGE.md) (Proposed — Developer membuat bug, status `needs_triage`, Requirement bersyarat)
**Applicable Policy IDs:** AI-006, SDLC-001, AUTH-013, DOC-002

Opsi diturunkan dari program [BUG-INTAKE-SLA §4](../../plans/BUG_INTAKE_SLA_PROGRAM_PLAN.md); keputusan
D1, D4 dan opsi 4.4 disetujui Owner 2026-12-01.

## 1. Kondisi sekarang

Satu model `bugs` untuk bug QA staging dan production, dibuat oleh Owner/Admin/QA dengan Feature,
Requirement dan assignee Developer wajib; status awal `open`. Alur resolusi Developer → retest QA →
`verified`/`reopened` sudah ada dan dipakai ulang.

## 2. Opsi

|                              | Opsi A: perluas model bug (dipilih)                                                                             | Opsi B: tunggu SIMPLE-UI P8a lalu tambah                    | Opsi 0: tidak dikerjakan |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------ |
| Ringkasan                    | `bugs.source`, `release_id`, environment `development`, status `needs_triage`; Developer mencatat; QA triase    | P8a dikerjakan dulu di SIMPLE-UI, lalu sumber lain menyusul | Biarkan seperti sekarang |
| Pro                          | Satu model bug lintas sumber; dipakai USER-TICKETS dan laporan                                                  | Tidak mengubah urutan SIMPLE-UI                             | —                        |
| Kontra                       | Migrasi dan CHECK bersyarat di tabel `bugs`                                                                     | `source` dirancang dua kali; tiket tertunda                 | Masalah P1/P5 tetap      |
| Lapisan terdampak (FE/BE/DB) | DB, API, contracts, web                                                                                         | DB, API, web                                                | —                        |
| Data / migrasi               | Aditif: kolom baru, enum diperluas, `requirement_id` dan `assignee_id` nullable bersyarat                       | Sama, dua kali                                              | —                        |
| Authorization                | Developer boleh `POST bugs` hanya `dev_finding` + `needs_triage`; triase QA/Owner/Admin                         | Sama                                                        | —                        |
| Shared contract              | `bug.ts` diperluas                                                                                              | Sama                                                        | —                        |
| Estimasi WRA                 | 8/16 per phase (dipecah 3 phase)                                                                                | 10/16                                                       | —                        |
| Risiko & rollback            | Gate readiness bisa berubah tanpa sengaja → test regresi `unverified_bugs`; rollback = revert PR + migrasi down | Sama + koordinasi lintas Feature                            | —                        |

## 3. Rekomendasi

Opsi A, dipecah BI-P1 (model + Developer mencatat), BI-P2 (antrean triase), BI-P3 (Bug Hub lintas
sumber).

## 4. Dampak policy

Perlu ADR sebelum implementasi (`DOC-002`): Developer boleh membuat bug (pengecualian dari aturan
pembuat bug sekarang) dan status `needs_triage` yang belum masuk antrean perbaikan. Akses baca bug tetap
`AUTH-013`.

## 5. Keputusan

**Dipilih:** Opsi A — oleh reyand (Owner), 2026-12-01, chat keputusan BUG-INTAKE-SLA G0/G1 "D1–D7 sesuai rekomendasi".
**Ditolak:** Opsi B (model `source` dirancang dua kali); Opsi 0 (masalah tetap).
