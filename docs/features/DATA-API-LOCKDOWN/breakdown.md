# DATA-API-LOCKDOWN — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, DATA-007

## Aturan pemecahan

Satu phase: perubahan hanya di database, tanpa kontrak atau UI.

## 1. Peta phase

| Phase | Tujuan (hasil yang bisa dilihat user) | AC                     | WRA  | Bergantung pada | Status          |
| ----- | ------------------------------------- | ---------------------- | ---- | --------------- | --------------- |
| P1    | Data hanya terbaca lewat API qlickHub | AC-1.1, AC-2.1, AC-3.1 | 6/16 | —               | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Kunci Data API

| Task ID | Layer | Pekerjaan                                                             | File/path perkiraan                                                         | AC                     | Bukti selesai    | Assignee |
| ------- | ----- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------- | ---------------- | -------- |
| P1-DB-1 | DB    | Migrasi RLS + REVOKE `anon`/`authenticated` (sekarang dan default)    | `apps/api/src/db/migrations/20261213000107-lock-down-supabase-data-api.cjs` | AC-1.1, AC-2.1         | integration test | Claude   |
| P1-QA-1 | QA    | Test migrasi + penjaga tabel baru; suite penuh; verifikasi Production | `apps/api/src/db/__tests__/dataApiLockdownMigration.test.ts`                | AC-1.1, AC-2.1, AC-3.1 | testing.md       | Claude   |

**Disetujui:** Owner (reyand), 2026-12-13 — chat "aku ingin kamu yang bereskan semua" atas daftar keputusan yang memuat "Data API atau RLS Supabase".
