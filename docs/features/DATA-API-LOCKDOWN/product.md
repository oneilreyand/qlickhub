# DATA-API-LOCKDOWN — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh PO
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, SDLC-001, DATA-006, DATA-007

## 1. Tujuan dan pengguna

Data aplikasi hanya bisa dibaca dan diubah lewat API qlickHub. Tidak ada perubahan tampilan.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                           | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                         | Role  | Bukti minimum (E-level)          |
| ------ | ------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | -------------------------------- |
| REQ-1  | Role Data API tidak bisa membaca data | AC-1.1 | Given role `anon`/`authenticated` punya SELECT di tabel `public` When migrasi berjalan Then `has_table_privilege` SELECT = false untuk tabel lama dan tabel yang dibuat sesudahnya | Owner | E3 — integration test PostgreSQL |
| REQ-2  | Semua tabel `public` ber-RLS          | AC-2.1 | Given semua migrasi dijalankan Then tidak ada tabel `public` dengan `rowsecurity = false` (tabel baru wajib menyalakannya)                                                         | Owner | E3 — integration test            |
| REQ-3  | Aplikasi tetap berjalan               | AC-3.1 | Given RLS menyala When suite API/web dan E2E dijalankan Then lulus; di Production `/v1/health` `connected` dan halaman inti terbuka                                                | Owner | E3 + E4                          |

## 3. User flow

Tidak ada alur pengguna baru; pengguna tidak melihat perubahan.

| Langkah | Layar / route | Aksi user                      | Respons sistem                            | AC terkait |
| ------- | ------------- | ------------------------------ | ----------------------------------------- | ---------- |
| 1       | Semua halaman | Memakai aplikasi seperti biasa | Data terbaca lewat API seperti sebelumnya | AC-3.1     |
