# BUG-SOURCES — Tahap 6: Release & Close

**Status:** Selesai — BI-P1–P3 dan perbaikan triase di Production; G6 diterima dengan gap (2026-12-13)
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003, QA-011

## 1. Merge dan deploy

| Phase      | PR   | Tier | File Tier 2               | Merge commit | Memicu deploy Production? | Deployment ID / waktu                                                   |
| ---------- | ---- | ---- | ------------------------- | ------------ | ------------------------- | ----------------------------------------------------------------------- |
| P1         | #163 | 2    | 8 file (`owner-approved`) | `8548d450`   | ya — Vercel auto-deploy   | 2026-12-08 17:55 WIB; migrasi `20261208000105` diterapkan sebelum merge |
| P2+P3      | #164 | 2    | 4 file (`owner-approved`) | `da9e37c6`   | ya                        | 2026-12-09 17:54 WIB; tanpa migrasi                                     |
| Fix triase | #167 | 2    | 1 file (`owner-approved`) | `f99da115`   | ya                        | 2026-12-11 18:16 WIB; tanpa migrasi                                     |

CI `main` merah sejak #127 (2026-12-10) karena E2E triase AC-3.1 (QA di luar Feature mendapat 403
dari route Task, `AUTH-013`); hijau lagi setelah #167 (verify + e2e, run CI #503).

Bila merge ke `main` otomatis men-deploy Production, catat di sini dan pastikan persetujuan deploy
tercakup (lihat ADR-029 butir 5).

## 2. Verifikasi di environment target

| AC           | Environment | Observasi / perintah                                                                                                                                                                                                               | Level            | Hasil                  |
| ------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------- |
| AC-3.1       | Production  | `GET …/bugs/:bugId/triage-options` live: bug tak dikenal → 404 "Bug not found in this workspace." (2026-12-11 19:39 WIB). Triase dari layar oleh QA di luar Feature belum diobservasi: tidak ada bug `needs_triage` di `essential` | E3 + sebagian E4 | lulus sebagian         |
| AC-4.1       | Production  | `/bugs` sebagai Support dialihkan ke `/tickets`; `GET …/bugs` 403 untuk Support                                                                                                                                                    | E4               | lulus (sisi penolakan) |
| `/v1/health` | Production  | `connected`, migrasi terakhir `20261209000106` (2026-12-11 19:32 WIB)                                                                                                                                                              | E4               | lulus                  |
| AC lain      | Production  | Belum diobservasi langsung; bukti E3/E4 di [testing.md](testing.md) (integrasi + E2E CI hijau di `main`)                                                                                                                           | E3               | —                      |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| QA sign-off        | Diterima dengan gap — Claude (agen QA), 2026-12-13, atas delegasi Owner. Dasar: verifier G5 independen "Accepted with gaps" ([testing.md](testing.md) §5); gap (4) diperbaiki di #169, gap (6) backfill dijalankan ulang ([testing.md](testing.md) §2); CI `main` hijau setelah #167 |
| Keputusan rilis PO | Diterima — Owner (reyand) mendelegasikan penutupan G6 ke Claude lewat chat 2026-12-13 ("aku ingin kamu yang bereskan semua"); berlaku saat Owner me-merge PR penutupan ini                                                                                                           |
| Gap yang diterima  | (1) Triase dari layar Production oleh QA di luar Feature belum diobservasi — dibuktikan E3 integrasi dan E2E CI; diobservasi saat ada temuan Developer pertama. (2) "+ Catat bug" di Bug Hub belum ada (PHASE-03 §4) — follow-up, bukan blocker                                      |
| Rollback plan      | Revert merge #167/#164/#163 di `main` sesuai urutan terbalik (Vercel deploy ulang otomatis). Migrasi `000105` tetap; kolom baru punya default. Pelaksana: Owner                                                                                                                      |

## 4. Metrik sukses (dari problem.md)

| Metrik                        | Baseline         | Target                      | Hasil setelah rilis                                   | Kapan diukur ulang |
| ----------------------------- | ---------------- | --------------------------- | ----------------------------------------------------- | ------------------ |
| Bug temuan Developer tercatat | 0 (tidak bisa)   | Semua temuan pilot tercatat | belum diukur (Production dicek 30 hari setelah rilis) | 2027-01-13         |
| Bug keluar triase lengkap     | tidak ada triase | 100%                        | belum diukur                                          | 2027-01-13         |
| Bug dengan asal tercatat      | 0%               | 100% bug baru               | 100% bug baru (kolom `source` wajib, NOT NULL)        | 2027-01-13         |

## 5. Checklist penutupan

- [x] Report: [BUG_SOURCES_2026-12-13.md](../../reports/BUG_SOURCES_2026-12-13.md)
- [x] Stage Tracker di [README.md](README.md) diperbarui
- [x] `docs/features/FEATURE_CATALOG.md` diperbarui
- [x] SSoT/ADR terdampak sudah sesuai implementasi (ADR-048, QA-011)
- [ ] `TODO.md` → tetap di item program BUG-INTAKE-SLA (TICKET-SLA dan laporan belum selesai); bagian BUG-SOURCES ditandai selesai
- [x] Follow-up tertaut: "+ Catat bug" di Bug Hub (PHASE-03 §4)
