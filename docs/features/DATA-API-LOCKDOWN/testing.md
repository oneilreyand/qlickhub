# DATA-API-LOCKDOWN — Tahap 5: Test & Review

**Status:** Berjalan — bukti E4 Production 2026-12-14; menunggu verifier/CI
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, DATA-007

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI | API/PostgreSQL                                                                                                    | UAT/runtime                                                                  | Status                      |
| ------ | ----- | ---------------- | -------------- | ------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------- |
| AC-1.1 | P1    | E3               | E4             | —       | `dataApiLockdownMigration` (role pengganti: SELECT `users` true → false; tabel lama dan baru; migrasi ulang aman) | Production setelah migrasi: `role_table_grants` untuk `anon`/`authenticated` | Kandidat — lulus 2026-12-14 | Lulus |
| AC-2.1 | P1    | E3               | E4             | —       | `dataApiLockdownMigration` (tidak ada tabel `public` tanpa RLS)                                                   | Production: `rls_on = tables`                                                | Kandidat — lulus 2026-12-14 | Lulus |
| AC-3.1 | P1    | E3 + E4          | E4             | —       | suite API integration penuh dengan RLS menyala                                                                    | `/v1/health` + halaman inti setelah migrasi                                  | Kandidat — lulus 2026-12-14 | Lulus |

## 2. Outcome pemeriksaan

| Perintah / observasi                                                                                            | Environment                                  | Exit code | Pass / fail / skip / warn                                                                                                                                                                                                                                                  | AC             | Outcome | Tindak lanjut   |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------- | --------------- |
| Pemeriksaan awal Production (SQL Editor, baca-saja)                                                             | Supabase Production, 2026-12-13              | —         | 77 tabel, 6 ber-RLS; owner `postgres`, `rolbypassrls` true; `anon`/`authenticated` SELECT                                                                                                                                                                                  | —              | sukses  | dasar perubahan |
| `node --test dist/db/__tests__/dataApiLockdownMigration.test.js`                                                | PostgreSQL 16 lokal, migrasi sampai `000107` | 0         | 2 pass                                                                                                                                                                                                                                                                     | AC-1.1, AC-2.1 | sukses  | —               |
| `npm --prefix apps/api run test:integration` (DB baru, 91 migrasi, RLS menyala di semua tabel)                  | PostgreSQL 16 lokal                          | 0         | 814 pass / 0 fail / 0 skip                                                                                                                                                                                                                                                 | AC-3.1         | sukses  | —               |
| `npx vitest run` (apps/web)                                                                                     | jsdom                                        | 0         | 170 file, 998 pass / 0 fail                                                                                                                                                                                                                                                | AC-3.1         | sukses  | —               |
| `npm run validate`, typecheck, lint (0 error, 16 warning lama), `docs:check`, `docs:completeness`, `sdlc:check` | lokal                                        | 0         | lulus                                                                                                                                                                                                                                                                      | —              | sukses  | —               |
| Migrasi Production lewat Supabase SQL Editor (SQL setara + baris `SequelizeMeta`), lalu kueri cek               | Supabase Production, 2026-12-14 08:42 WIB    | —         | 77 tabel / 77 ber-RLS; `has_table_privilege` SELECT `users` untuk `anon` dan `authenticated` = false; 0 grant tabel `public` untuk keduanya; default privilege `postgres` tanpa `anon`/`authenticated` (yang tersisa milik `supabase_admin`, bukan pembuat tabel aplikasi) | AC-1.1, AC-2.1 | sukses  | —               |
| `GET /v1/health`; login Owner; halaman `/tickets`, `/bugs`, `/tickets/3`                                        | Production, 2026-12-14 08:43–08:50 WIB       | —         | `connected`, migrasi terakhir `000107`, 91 migrasi; halaman memuat data                                                                                                                                                                                                    | AC-3.1         | sukses  | —               |

Kegagalan tidak dihapus dari tabel.

## 3. Bukti UI (bila UI berubah)

Tidak ada perubahan UI.

## 4. Quality review

| Area                        | Yang diperiksa                                                  | Temuan                             | Status     |
| --------------------------- | --------------------------------------------------------------- | ---------------------------------- | ---------- |
| Reuse / DRY                 | Pola `ENABLE ROW LEVEL SECURITY` + `REVOKE` di migrasi `000065` | Diikuti                            | none found |
| Duplikasi / tumpang tindih  | Tabel yang sudah ber-RLS                                        | Dilewati (hanya `NOT rowsecurity`) | none found |
| Kode usang / tidak terpakai | —                                                               | —                                  | none found |
| Boundary & best practice    | Role Supabase tidak ada di lokal/CI                             | REVOKE dibungkus `IF EXISTS`       | none found |
| Bukti regresi               | Suite penuh                                                     | Lihat §2                           | resolved   |

## 5. Hasil verifier

| Phase | Verifier | Bukti yang diperiksa | Hasil    | Gap |
| ----- | -------- | -------------------- | -------- | --- |
| P1    | —        | —                    | Menunggu | —   |
