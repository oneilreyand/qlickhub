# SESSION-CHECK-RESILIENCE — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — tidak ada policy yang berubah
**Applicable Policy IDs:** SDLC-001, AUTH-001, AUTH-005

## Opsi

| Opsi             | Isi                                                                                                                               | Pro                                | Kontra                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------- |
| A (dipilih)      | API membedakan sesi berakhir dari gangguan; web menampilkan alasan atau tombol coba lagi; cookie diperpanjang saat halaman dibuka | Memperbaiki semua penyebab di kode | Menyentuh middleware autentikasi (Tier 2)                                             |
| B                | Perbaikan di web saja                                                                                                             | Tier 1                             | Galat database tetap mengeluarkan orang, dan alasan sesi berakhir tidak diketahui web |
| Tidak dikerjakan | Biarkan                                                                                                                           | Tanpa kerja                        | Masalah berulang                                                                      |

## Decision Snapshot

Opsi A. Akses tetap tertutup bila sesi tidak bisa diperiksa: API menjawab 500, bukan meloloskan
permintaan, dan halaman tidak menampilkan isi. Yang berubah hanya jawabannya, supaya web tidak
mengira orang itu sudah keluar.

Perpanjangan saat halaman dibuka memakai aturan sesi geser yang sudah ada (`touchSession`), dengan
jarak minimal lima menit. Pemanggil Bearer tidak menerima cookie.

Rollback: revert commit. Cookie yang sudah diperpanjang tetap sah.
