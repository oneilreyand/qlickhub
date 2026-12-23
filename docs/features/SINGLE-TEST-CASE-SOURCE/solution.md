# SINGLE-TEST-CASE-SOURCE — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalakan")
**Applicable Policy IDs:** SDLC-001, QA-001, QA-002

## Opsi

| Opsi             | Isi                                                                               | Pro                                | Kontra                                      |
| ---------------- | --------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------- |
| A (rekomendasi)  | Hapus jalur tulis lama, baca hanya `test_cases`, pindahkan sisa data menjadi draf | Satu sumber; tidak ada data hilang | Tool MCP lama hilang; perlu migrasi data    |
| B                | Batasi jalur lama hanya untuk QA                                                  | Perubahan kecil                    | Dua sumber dan status tanpa bukti tetap ada |
| Tidak dikerjakan | Biarkan                                                                           | Tanpa kerja                        | Masalah berulang                            |

## Decision Snapshot

Opsi A. Policy tidak berubah: `QA-001` dan `QA-002` sudah menetapkan Test Case milik QA dan hasil hanya
dari Test Run, jadi tidak perlu ADR. Tabel lama tidak dihapus supaya asal data tetap dapat ditelusuri.
Pembatasan impor (ADR-001 butir 4) dikerjakan di Phase 3; notifikasi QA terpisah.

## Phase 2

Setelah uji Production, Owner menyetujui bahwa Test Case wajib punya AC sebelum aktif:
[ADR-057](../../adr/ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md).

## Phase 3

Impor hanya untuk QA dan setiap Test Case baru dimulai sebagai draf:
[ADR-058](../../adr/ADR-058-QA-ONLY-TEST-CASE-IMPORT.md).
