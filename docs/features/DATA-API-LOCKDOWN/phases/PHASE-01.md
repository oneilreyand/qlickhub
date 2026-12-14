# DATA-API-LOCKDOWN — Tahap 4: Build Phase 01 — Kunci Data API

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-2.1, AC-3.1
**Applicable Policy IDs:** AI-009, AI-013, AI-014, DATA-006, DATA-007

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P1-DB-1, P1-QA-1                                                                                                                                                                                                       |
| Branch / baseline commit         | `fix/supabase-data-api-lockdown` @ `main` `80ab2c78`                                                                                                                                                                   |
| File/path yang diizinkan         | migrasi `20261213000107`, test `dataApiLockdownMigration`, dokumen DATA-API-LOCKDOWN, ADR-050, `POLICY_REGISTRY.md` (DATA-007), `FEATURE_CATALOG.md`, `TODO.md`                                                        |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke Mac → Owner push → PR → migrasi Production sebelum merge (ADR-039) → merge                                                                                                             |
| Pemeriksaan yang akan dijalankan | test migrasi PostgreSQL, suite API/web penuh, E2E, validate, sdlc:check; Production `/v1/health` + halaman inti setelah migrasi                                                                                        |
| Risiko & recovery                | Aplikasi terkunci bila koneksinya bukan pemilik tabel → dicek dulu: `postgres` pemilik semua tabel dan `rolbypassrls = true`. Pemulihan darurat: `ALTER TABLE … DISABLE ROW LEVEL SECURITY` per tabel lewat SQL Editor |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                                                                                       |
| Disetujui                        | Owner (reyand), 2026-12-13 — chat "aku ingin kamu yang bereskan semua" atas daftar keputusan yang memuat "Data API atau RLS Supabase"                                                                                  |

## 2. Log perubahan

| Task    | File berubah                                     | Ringkasan                                                                                                                                                                                                                                           |
| ------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1-DB-1 | `20261213000107-lock-down-supabase-data-api.cjs` | `ENABLE ROW LEVEL SECURITY` untuk tiap tabel `public` yang belum; bila role ada: `REVOKE ALL` tabel/sequence/function dari `anon` dan `authenticated`, serta `ALTER DEFAULT PRIVILEGES … REVOKE` untuk objek baru. `down` sengaja kosong (ADR-050). |
| P1-QA-1 | `db/__tests__/dataApiLockdownMigration.test.ts`  | Penjaga: tidak ada tabel `public` tanpa RLS. Uji REVOKE memakai role pengganti `anon`/`authenticated` dengan grant gaya Supabase, termasuk tabel yang dibuat sesudah migrasi dan migrasi ulang.                                                     |

## 3. Pemeriksaan

Dicatat di [testing.md](../testing.md).

## 4. Deviasi

| Deviasi                              | Alasan                                                                                          | Dalam scope? | Persetujuan baru? |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------ | ----------------- |
| `down` tidak mengembalikan hak akses | Membuka lagi Data API mengembalikan celah; pemberian ulang lewat migrasi terpisah yang ditinjau | Ya           | Tidak             |

## 5. Hasil

- Satu PR Tier 2 (migrasi), migrasi Production sebelum merge.
