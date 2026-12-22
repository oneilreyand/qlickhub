# TASK-DESCRIPTION-LIMIT — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-22 ("ok jalankan")
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — tidak ada policy yang berubah
**Applicable Policy IDs:** SDLC-001, CONTRACT-001

## Opsi

| Opsi             | Isi                                                                                       | Pro                                                       | Kontra                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A (dipilih)      | Batas 20.000 lewat satu konstanta kontrak, ditambah penghitung dan pesan galat yang jelas | Diagram muat; sama dengan batas detail Bug; tanpa migrasi | Respons daftar task dan riwayat aktivitas bisa lebih besar; menyentuh MCP (Tier 2) |
| B                | Batas tetap 5.000, hanya penghitung dan pesan galat                                       | Tier 1; tanpa perubahan kontrak                           | Diagram bergaya tetap tidak muat                                                   |
| Tidak dikerjakan | Biarkan                                                                                   | Tanpa kerja                                               | Masalah berulang                                                                   |

## Decision Snapshot

Opsi A. Riwayat aktivitas menyimpan deskripsi lama dan baru setiap kali diubah, jadi satu perubahan
paling banyak menyimpan 2 × 20.000 karakter. Batas badan permintaan 100 kB tetap cukup: 20.000
karakter tiga-byte kira-kira 60 kB (dibuktikan di [testing.md](testing.md)). Ukuran respons daftar
task dengan banyak deskripsi panjang belum diukur (`unverified`).

Rollback: revert commit. Deskripsi yang terlanjur lebih dari 5.000 karakter tetap terbaca, tetapi
baru bisa disimpan ulang setelah dipangkas.
