# DATA-API-LOCKDOWN — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003, DATA-007

## 1. Merge dan deploy

| Phase | PR       | Tier | File Tier 2 | Merge commit | Memicu deploy Production? | Deployment ID / waktu |
| ----- | -------- | ---- | ----------- | ------------ | ------------------------- | --------------------- |
| P1    | menunggu | 2    | migrasi     | —            | ya                        | —                     |

## 2. Verifikasi di environment target

| AC                     | Environment | Observasi / perintah        | Level | Hasil |
| ---------------------- | ----------- | --------------------------- | ----- | ----- |
| AC-1.1, AC-2.1, AC-3.1 | Production  | Menunggu migrasi Production | E4    | —     |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA sign-off        | Menunggu                                                                                                                                                                    |
| Keputusan rilis PO | Menunggu                                                                                                                                                                    |
| Gap yang diterima  | —                                                                                                                                                                           |
| Rollback plan      | Darurat: `ALTER TABLE … DISABLE ROW LEVEL SECURITY` dan `GRANT` ulang lewat SQL Editor; aplikasi sendiri tidak bergantung pada hak `anon`/`authenticated`. Pelaksana: Owner |
