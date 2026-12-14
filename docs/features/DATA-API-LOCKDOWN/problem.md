# DATA-API-LOCKDOWN — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh PO/Owner
**Applicable Policy IDs:** SDLC-001, DATA-006, DATA-007

## 1. Masalah

Database Production (Supabase) membuka semua tabel `public` untuk role Data API `anon` dan
`authenticated`. Aplikasi tidak memakai Data API, tetapi siapa pun yang memegang anon key project
bisa membaca isi tabel lewat PostgREST, termasuk `users.password_hash`, data pelapor tiket, dan
seluruh data kerja Workspace.

## 2. Bukti masalah

| Bukti                                                                               | Sumber                                                                                                 | Level |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----- |
| 77 tabel di `public`, hanya 6 ber-RLS                                               | Supabase SQL Editor (Production), 2026-12-13: `pg_tables.rowsecurity`                                  | E3    |
| `anon` dan `authenticated` punya SELECT di tabel `public`                           | `information_schema.role_table_grants`, query yang sama                                                | E3    |
| Aplikasi tersambung sebagai `postgres` (pemilik semua tabel, `rolbypassrls = true`) | `current_user`, `pg_roles`, `pg_tables.tableowner`                                                     | E3    |
| Kode web/API tidak memakai klien atau kunci Supabase                                | `import.meta.env` hanya `VITE_API_URL` + `VITE_FIREBASE_*`; git grep pola JWT anon/service_role kosong | E1    |

## 3. Siapa yang terdampak

| Role                             | Situasi                                                    | Seberapa sering                  | Dampak                               |
| -------------------------------- | ---------------------------------------------------------- | -------------------------------- | ------------------------------------ |
| Semua pengguna dan pelapor tiket | Data pribadi dan hash password terbaca bila anon key bocor | Setiap saat selama celah terbuka | Kebocoran data, pengambilalihan akun |
| Owner                            | Kewajiban menjaga data pelanggan                           | —                                | Risiko hukum dan kepercayaan         |

## 4. Bila tidak dikerjakan

Keamanan data bergantung sepenuhnya pada kerahasiaan anon key, yang oleh Supabase diperlakukan
sebagai kunci publik.
