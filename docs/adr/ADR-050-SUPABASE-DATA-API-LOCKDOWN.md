# ADR-050: Supabase Data API Lockdown

**Status:** Accepted (Owner, 2026-12-13)
**Feature:** [DATA-API-LOCKDOWN](../features/DATA-API-LOCKDOWN/README.md)
**Applicable Policy IDs:** DATA-006, DATA-007

## Context

qlickHub memakai Supabase hanya sebagai PostgreSQL: API Express tersambung sebagai `postgres`
(pemilik semua tabel, BYPASSRLS) lewat pooler. Supabase juga menyalakan Data API (PostgREST) dan,
secara bawaan, memberi role `anon` dan `authenticated` hak atas tabel `public`. Di Production 71 dari
77 tabel tanpa RLS, sehingga pemegang anon key project bisa membaca data, termasuk hash password.

## Decision

1. Semua tabel `public` menyalakan Row Level Security tanpa policy.
2. Hak `anon` dan `authenticated` atas tabel, sequence, dan function `public` dicabut, termasuk hak
   bawaan untuk objek yang dibuat `postgres` kemudian.
3. Tabel baru wajib menyalakan RLS di migrasinya; test `dataApiLockdownMigration` menjaganya (DATA-007).
4. Migrasi ini tidak di-rollback; membuka lagi Data API butuh ADR baru.

## Consequences

- Aplikasi tidak berubah perilaku (koneksi pemilik melewati RLS).
- Bila kelak memakai Supabase Auth/Data API/Storage dari browser, policy RLS dan grant per tabel harus
  dirancang lewat ADR baru.
- Tim harus menambahkan `ENABLE ROW LEVEL SECURITY` di setiap migrasi pembuat tabel.
