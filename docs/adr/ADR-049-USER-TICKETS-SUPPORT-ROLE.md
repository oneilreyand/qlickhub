# ADR-049 — User tickets, the support role and reporter data

- **Status:** Accepted — G2 USER-TICKETS disetujui Owner 2026-12-08; role `support` dan aturan data pelapor diterapkan ke SSoT di PR TK-P1, sebelum kode TK-P1
- **Date:** 2026-12-07
- **Decision owner:** Owner; arah disetujui di G0/G1 program BUG-INTAKE-SLA 2026-12-01 (D2, D3, D5, D7)
- **Feature:** [USER-TICKETS](../features/USER-TICKETS/README.md)

## Context

Keluhan pengguna akhir tidak punya tempat di qlickHub. Bug bersifat teknis (Feature + Requirement) dan
dibaca Developer/PO, sehingga tidak cocok menyimpan data pribadi pelapor. CS tidak punya role.

## Decision

1. **Tiket entitas sendiri:** `support_tickets` dengan riwayat append-only `ticket_events`; banyak tiket
   bisa menaut ke satu bug (`ticket_bug_links`). Bug dari tiket memakai `source = user_ticket` (ADR-048).
2. **Role `support`:** role Workspace baru yang hanya membuka modul tiket; semua modul lain menolaknya.
   Owner/Admin dan QA juga mengelola tiket. Hanya QA/Owner/Admin yang menjadikan tiket bug.
3. **Data pelapor:** nama, kanal, dan ID pelanggan disimpan; hanya terbaca oleh Support, QA, Owner, Admin.
   Developer dan PO melihat ringkasan tiket di bug tanpa data pelapor. Kontak (email/telepon) baru
   disimpan setelah kebijakan privasi perusahaan dikonfirmasi (U3).
4. **Feature penampung:** bila tidak ada Feature yang cocok, bug dari tiket masuk Feature root
   "Perbaikan production" yang dibuat sekali per Workspace.
5. **Selesai:** tiket `resolved` hanya bila **semua** bug tertautnya `verified`, atau tiket ditutup
   dengan alasan. _Diubah 2026-12-13 (Owner, delegasi): syarat "punya `release_id`" dihapus karena
   `bugs.release_id` hanya berlaku untuk bug `production` (CHECK `ck_bugs_release_production`); lihat
   USER-TICKETS PHASE-02 §4._

## Alternatives and consequences

Tiket sebagai bug (`source = user_ticket` saja) ditolak karena data pribadi ikut terbaca semua pembaca bug
dan duplikat menjadi bug ganda. Konsekuensi: role baru menyentuh semua middleware role (perlu matriks test
403), tabel baru, aturan redaksi baru, dan baris baru di `POLICY_REGISTRY.md` saat Accepted.
