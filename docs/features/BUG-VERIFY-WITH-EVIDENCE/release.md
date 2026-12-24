# BUG-VERIFY-WITH-EVIDENCE — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

| Phase | PR  | Tier | Syarat sebelum merge                                 | Memicu deploy Production? |
| ----- | --- | ---- | ---------------------------------------------------- | ------------------------- |
| P1    | —   | 2    | Migrasi terpasang di Production oleh Owner; CI hijau | Ya                        |
| P2    | —   | 1    | P1 live                                              | Ya                        |
| P3    | —   | 2    | P1 live                                              | Ya                        |

## 2. Verifikasi di environment target

Setelah P2: satu bug production dan satu tiket diverifikasi dengan akun QA di Production (E4).

## 3. Rollback plan

Sebelum ada catatan verifikasi: revert PR, lalu migrasi mundur. Setelah ada: tabel dan bukti dipertahankan,
perbaikan dikirim sebagai PR baru.

## 4. Metrik sukses

Diukur setelah P2 rilis; definisinya di [problem.md](problem.md) §5.
