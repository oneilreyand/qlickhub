# BE-HYGIENE-TIER2-P2 — Tahap 6: Release & Close

**Status:** Draft
**Gerbang:** G6 — menunggu PR dibuka dan label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

| Phase | PR      | Tier | File Tier 2                                                                        | Merge commit | Memicu deploy Production?                                                           | Deployment ID / waktu     |
| ----- | ------- | ---- | ---------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------- | ------------------------- |
| P1    | Pending | 2    | `policies/**`, `modules/auth/**`, `modules/mcp/**`, `http/middleware/**`, `app.ts` | Pending      | Tidak (refactor internal backend; deploy saat merge oleh pipeline CI/CD jika aktif) | Menunggu `owner-approved` |

## 2. Verifikasi di environment target

| AC            | Environment      | Observasi / perintah                                                                          | Level | Hasil                                                   |
| ------------- | ---------------- | --------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------- |
| AC-1.1–AC-4.1 | Local PostgreSQL | `npm run validate` (exit 0) & `test:integration` (884/885, 1 fail `requirement_code_renames`) | E3    | Accepted with gaps (tunggu CI hijau & `owner-approved`) |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                         |
| ------------------ | --------------------------------------------------------------------------- |
| QA sign-off        | Menunggu bukti integrasi Phase 1 & CI hijau                                 |
| Keputusan rilis PO | Menunggu `owner-approved` pada PR Tier 2                                    |
| Gap yang diterima  | Cast library boundary `express-rate-limit` vs Express 5 tetap dipertahankan |
| Rollback plan      | `git revert` PR squash commit; tidak ada migrasi DB yang perlu di-rollback  |

## 4. Metrik sukses (dari problem.md)

| Metrik                                | Baseline      | Target                                 | Hasil setelah rilis | Kapan diukur ulang     |
| ------------------------------------- | ------------- | -------------------------------------- | ------------------- | ---------------------- |
| Literal duplikat `['owner', 'admin']` | 34 lokasi     | 0 literal duplikat di luar `shared.ts` | Menunggu verifikasi | Setelah commit Phase 1 |
| Fungsi legacy `formatProblemDetails`  | 1 fungsi mati | Dihapus beserta test alias-nya         | Menunggu verifikasi | Setelah commit Phase 1 |

## 5. Checklist penutupan

- [ ] Stage Tracker di [README.md](README.md) diperbarui menjadi `Selesai`
- [ ] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] PR Tier 2 berlabel `owner-approved` dan CI hijau di `main`
- [ ] Tidak ada follow-up regressif yang terbuka
