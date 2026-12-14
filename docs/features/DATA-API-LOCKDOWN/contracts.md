# DATA-API-LOCKDOWN — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, DATA-007

## Data and relations

Tidak ada tabel atau kolom baru. Semua tabel `public` menyalakan Row Level Security tanpa policy;
hanya pemilik tabel (`postgres`) dan role ber-BYPASSRLS yang melihat baris.

## API and executable contract

Tidak ada perubahan endpoint atau contract. Data API Supabase (PostgREST) tidak lagi mendapat hak
atas tabel, sequence, dan function `public`.

## Boundary notes

Migrasi baru yang membuat tabel wajib `ALTER TABLE … ENABLE ROW LEVEL SECURITY` (DATA-007);
test `dataApiLockdownMigration` gagal bila lupa.
