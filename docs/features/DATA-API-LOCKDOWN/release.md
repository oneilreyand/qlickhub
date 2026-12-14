# DATA-API-LOCKDOWN — Tahap 6: Release & Close

**Status:** Berjalan — migrasi Production sudah diterapkan; menunggu merge PR
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003, DATA-007

## 1. Merge dan deploy

| Phase | PR       | Tier | File Tier 2 | Merge commit | Memicu deploy Production? | Deployment ID / waktu |
| ----- | -------- | ---- | ----------- | ------------ | ------------------------- | --------------------- |
| P1    | menunggu | 2    | migrasi     | —            | ya                        | —                     |

## 2. Verifikasi di environment target

| AC             | Environment | Observasi / perintah                                                                                                                | Level | Hasil |
| -------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| AC-1.1, AC-2.1 | Production  | Migrasi `000107` diterapkan sebelum merge (2026-12-14 08:42 WIB); 77/77 tabel ber-RLS; `anon`/`authenticated` tanpa hak di `public` | E4    | lulus |
| AC-3.1         | Production  | `/v1/health` `connected` (91 migrasi); login Owner, `/tickets`, `/bugs`, detail tiket memuat data                                   | E4    | lulus |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA sign-off        | Menunggu                                                                                                                                                                    |
| Keputusan rilis PO | Menunggu                                                                                                                                                                    |
| Gap yang diterima  | —                                                                                                                                                                           |
| Rollback plan      | Darurat: `ALTER TABLE … DISABLE ROW LEVEL SECURITY` dan `GRANT` ulang lewat SQL Editor; aplikasi sendiri tidak bergantung pada hak `anon`/`authenticated`. Pelaksana: Owner |
