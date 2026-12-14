# DATA-API-LOCKDOWN — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner
**Problem:** [problem.md](problem.md)
**ADR:** [ADR-050](../../adr/ADR-050-SUPABASE-DATA-API-LOCKDOWN.md)
**Applicable Policy IDs:** AI-006, SDLC-001, DATA-006, DATA-007

## 1. Kondisi sekarang

Lihat [problem.md](problem.md) §2. Aplikasi hanya memakai koneksi `postgres` lewat pooler.

## 2. Opsi

|                              | Opsi A: migrasi RLS + REVOKE                                                                                                   | Opsi B: matikan Data API di dashboard                           | Opsi 0: tidak dikerjakan |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------ |
| Ringkasan                    | Migrasi menyalakan RLS di semua tabel `public` dan mencabut hak `anon`/`authenticated` (sekarang dan default untuk tabel baru) | Keluarkan `public` dari exposed schemas Data API                | Biarkan seperti sekarang |
| Pro                          | Tercatat di repo, teruji, berlaku di semua environment, tabel baru tetap tertutup                                              | Satu klik, tanpa kode                                           | —                        |
| Kontra                       | Perlu migrasi Production sebelum merge                                                                                         | Tidak tercatat di repo; mudah terbuka lagi; hak akses tetap ada | Celah tetap terbuka      |
| Lapisan terdampak (FE/BE/DB) | DB                                                                                                                             | Konfigurasi Supabase                                            | —                        |

## 3. Keputusan

**Opsi A.** Hak akses yang dicabut tidak bergantung pada konfigurasi dashboard, dan test menjaga
tabel baru tetap ber-RLS. Opsi B boleh ditambahkan kemudian sebagai lapisan kedua.

**Disetujui:** Owner (reyand), 2026-12-13 — chat "aku ingin kamu yang bereskan semua" atas daftar keputusan yang memuat "Data API atau RLS Supabase".
