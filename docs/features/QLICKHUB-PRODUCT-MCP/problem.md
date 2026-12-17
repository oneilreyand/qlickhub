# QLICKHUB-PRODUCT-MCP — Tahap 0: Problem

**Status:** Disetujui
**Gerbang:** G0 — disetujui Owner 2026-12-15 (v1–v3) & 2026-12-17 (Wave 2 `pilih b`)
**Applicable Policy IDs:** SDLC-001, DOC-003, AI-001

Anggota tim memakai agent AI yang berbeda-beda, tetapi data kerja ada di Qlick Hub. Saat ini belum
ada pintu MCP: hasil kerja di agent harus disalin manual ke aplikasi, dan agent tidak bisa membaca
AC, antrean, atau beban tim.

## Bukti dan fakta terkonfirmasi

- Owner meminta grooming di agent dan pembuatan tugas setelah hasilnya OK, 2026-11-03, dengan
  konfirmasi di agent tanpa approval sekali-pakai.
- Owner meminta MCP untuk setiap role dan berbagai agent (Claude, Codex, Antigravity, OpenCode, dan
  lainnya), 2026-11-18, termasuk agar agent mengetahui Developer yang tersedia dan bentrok timeline
  saat PO meng-assign.
- [ADR-036](../../adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md) menyatakan MCP
  dan autentikasi agent memerlukan keputusan P9 tersendiri; setiap write sudah mencatat actor
  `user`/`agent` dan channel.
- Endpoint yang dapat dipakai ulang per role sudah ada (task, requirement, bug, test management,
  readiness, kapasitas, blocker, Leader); pemetaannya di [contracts.md](contracts.md).
- Waktu yang terpakai untuk salin ulang: unknown; ukur saat pilot, jangan mengarang baseline.

## Masalah per role

| Role           | Masalah                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Owner/Admin/PO | Hasil grooming harus diketik ulang; saat assign tidak tahu bentrok jadwal tanpa membuka Timeline. |
| Developer      | Harus berpindah ke aplikasi untuk membaca AC, mengambil subtask, dan memperbarui status.          |
| QA             | Hasil uji (termasuk dari otomasi Playwright) dan bug dicatat manual ke aplikasi.                  |
| Owner/Admin    | Ringkasan Leader hanya dari UI; tidak bisa ditanyakan dari agent.                                 |

## Metrik sukses

| Metrik                   | Baseline              | Target rancangan                                           | Pengukuran                 |
| ------------------------ | --------------------- | ---------------------------------------------------------- | -------------------------- |
| Kompatibilitas client    | Belum diuji           | Client Tier A lolos UAT per rilis; Tier B dicatat hasilnya | UAT staging per client     |
| Salin ulang isi grooming | Unknown               | Tidak diperlukan pada alur sukses                          | Observasi Owner/PO         |
| Duplikasi akibat retry   | Belum diuji           | 0 duplikat untuk key/payload yang sama                     | PostgreSQL integration     |
| Isolasi Workspace/role   | Belum diuji lewat MCP | Tidak ada kebocoran, tidak ada hak melebihi REST/UI        | Negative integration tests |
| Pemakaian per role       | Unknown               | Diukur saat pilot; tidak ada target sebelum baseline       | Audit actor agent/channel  |

Di luar scope seluruh rilis: QA sign-off, keputusan rilis, governance decision, delete, pengelolaan
anggota/role, kapasitas orang lain oleh PO (`K9 = a`), link PR oleh Developer (`K10 = a`), angka KPI / Go-No-Go / tanggal rilis & PRD (`AI-021`), deployment oleh agent, dan aktivasi operasi otonom `docs/5`.

## Perluasan Wave 2 (disetujui Owner 2026-12-17)

Pasca-rilis `P1a`–`P9` dan aktifnya `BUG-SOURCES` / `USER-TICKETS` (`PR #167`, `PR #170`), audit API REST vs katalog MCP menemukan celah berikut di luar larangan `K6`:

- **Multi-akun OAuth (`S1` / `P10`):** user dengan akun QA/Dev/PO terpisah yang sudah login di web otomatis diarahkan ke _Continue as_ akun web tanpa tombol **"Masuk dengan akun lain"** maupun pencabutan grant self-service dari halaman OAuth.
- **Keterputusan siklus Bug (`S2` / `P11`):** MCP sudah punya write bug (`create_bug`, `triage_bug`, `record_bug_resolution`, retest, reopen), tetapi belum punya read bug sama sekali (`list_my_bugs`, `list_bugs`, `get_bug`, `triage-options`, `retest-history`, `activity`) maupun `update_bug`.
- **Celah lanjutan non-`K6` (`S3`–`S7` / `P12`–`P16`):** operasi langsung Task/Subtask/komentar-edit/link PO/Readiness findings/handoffs, Feature Spec sections/Folder/Requirements/Product Brief/QA Docs/Traceability, QA Test Cycle/AC versi, Leader Hub lengkap/Work Calendar/kapasitas pribadi/notifikasi/metadata attachment, serta tiket Support (`USER-TICKETS` kini sudah `Active`, sedangkan `TICKET-SLA`/integrasi masih di program `BUG-INTAKE-SLA`).

Unknown dan batas teknis yang diputuskan Owner ada di [solution.md](solution.md).
