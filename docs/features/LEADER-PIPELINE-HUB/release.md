# LEADER-PIPELINE-HUB — Tahap 6: Release & Close

**Status:** Draft
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

Merge ke `main` otomatis men-deploy Production (Vercel). Tidak ada phase yang menambah migrasi; migrasi
terakhir di Production tetap `20261119000104` (dari MEMBER-ACCESS-HUB P5).

| Phase                                                | PR   | Merge commit | Tier | File Tier 2                 |
| ---------------------------------------------------- | ---- | ------------ | ---- | --------------------------- |
| P1 Mesin kesehatan + tahap                           | #136 | `9943bec`    | 1    | —                           |
| P4 Ping PIC                                          | #137 | `b29c90d`    | 1    | —                           |
| P3 Beban tim berbasis poin                           | #140 | `8c0d80d`    | 1    | —                           |
| P2 Tab Ringkasan (+ P4 UI)                           | #143 | `e710d52`    | 1    | —                           |
| P5 Realtime                                          | #151 | `f580be1`    | 1    | —                           |
| P6 Metrik alur + timeframe kualitas                  | #152 | `0422a17`    | 1    | —                           |
| Penyelarasan desain + filter minggu (AC-2.2)         | #155 | `b01f131`    | 1    | —                           |
| Keputusan Owner 2026-12-01, area beban               | #156 | `538d649`    | 1    | —                           |
| P8 Beban kerja                                       | #157 | `348db9b`    | 1    | —                           |
| P9 Hambatan, P12 Detail Feature, P10 Alur & Kualitas | #159 | `631ad26`    | 1    | —                           |
| P11 Laporan tim                                      | #160 | `e4dbaa4`    | 1    | —                           |
| P7 Tahap Plan, Verif. Prod, Monitoring               | —    | —            | —    | Ditunda (SIMPLE-UI P7b/P8b) |

## 2. Verifikasi di environment target

Production `https://qlickhub.vercel.app`, 2026-12-07, read-only tanpa login:

- `GET /v1/health` → `status: ok`, database `connected`, migrasi terakhir
  `20261119000104-add-workspace-member-expiry.cjs`, 88 applied.
- Bundle frontend memuat `leaderService-Dgkj34HY.js` (memanggil `/leader/quality-board`, `/leader/team-report`,
  `/leader/features/`), `LeaderHubPage-DDdl0BqK.js` ("Lulus sekali uji") dan `LeaderFeatureDetailPage-DCVWjHrf.js`
  ("Kenapa terhambat").
- Tanpa login, semua `/v1/leader/*` menjawab 401. Ini tidak membedakan route yang ada dari yang tidak ada
  (autentikasi berjalan lebih dulu), jadi bukan bukti backend; buktinya ada di smoke dengan login.

**Belum dilakukan:** smoke dengan login sebagai Owner/Admin di Workspace nyata (buka lima tab dan satu Detail
Feature, tanpa Ping atau perubahan). Butuh Owner; Claude tidak memasukkan kata sandi.

## 3. QA sign-off dan keputusan rilis

Bukti uji: [testing.md](testing.md) — integration PostgreSQL per phase, Vitest, dan E4 browser
`apps/web/e2e/specs/leader-hub.spec.ts` (desktop + ponsel). Menunggu: review independen (G5), keputusan rilis
PO, dan penutupan oleh Owner (G6).

## 4. Metrik sukses (dari problem.md)

Diukur ulang 4 minggu setelah rilis phase terakhir di Workspace pilot (setelah 2027-01-04).

## 5. Checklist penutupan

- [x] Report di `docs/reports/` memakai `AGENT_REPORT_TEMPLATE.md` — [LEADER_PIPELINE_HUB_CLOSEOUT_2026-12-07](../../reports/LEADER_PIPELINE_HUB_CLOSEOUT_2026-12-07.md)
- [x] Stage Tracker di [README.md](README.md) diperbarui
- [x] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] SSoT/ADR terdampak sesuai implementasi — ADR-044/045 tidak berubah; ditinjau saat G5
- [ ] Smoke Production dengan login (Owner)
- [ ] Keputusan rilis PO dan penutupan Owner
- [ ] `TODO.md` → Done dan dipindah ke arsip (setelah G6; entri WORK-VISIBILITY masih memuat MEMBER-ACCESS-HUB P7)
