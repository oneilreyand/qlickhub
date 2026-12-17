# QA-KPI-DATA — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

| Phase | PR   | Tier | File Tier 2             | Merge commit | Memicu deploy Production? | Deployment ID / waktu                             |
| ----- | ---- | ---- | ----------------------- | ------------ | ------------------------- | ------------------------------------------------- |
| KD-P0 | #215 | 2    | dokumen                 | `3b5c3dc5`   | ya — Vercel auto-deploy   | 2026-12-17 12:06 WIB; tanpa migrasi               |
| KD-P1 |      | 2    | migrasi `000109` + kode |              | ya — Vercel auto-deploy   | migrasi Production dijalankan Owner sebelum merge |

Merge ke `main` otomatis men-deploy Production; migrasi tiap phase dijalankan Owner sebelum merge
(ADR-029 butir 5).

## 2. Verifikasi di environment target

| AC  | Environment | Observasi / perintah | Level | Hasil |
| --- | ----------- | -------------------- | ----- | ----- |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| QA sign-off        |                                                                                                            |
| Keputusan rilis PO |                                                                                                            |
| Gap yang diterima  |                                                                                                            |
| Rollback plan      | Revert PR per phase dalam urutan terbalik; migrasi down (kolom/tabel baru tanpa data lama yang bergantung) |

## 4. Metrik sukses (dari problem.md)

| Metrik | Baseline | Target | Hasil setelah rilis | Kapan diukur ulang |
| ------ | -------- | ------ | ------------------- | ------------------ |

## 5. Checklist penutupan

- [ ] Report di `docs/reports/`
- [ ] Stage Tracker di [README.md](README.md) diperbarui
- [ ] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] SSoT/ADR terdampak sudah sesuai implementasi (ADR-054, QA-012, RELEASE-005, AI-021)
- [ ] `TODO.md` diperbarui
