# FEAT-PO-CLICKUP-FLOW — Tahap 6: Release & Close

**Status:** Menunggu keputusan
**Gerbang:** G6 — keputusan rilis oleh PO; PR Tier 1 auto-merge setelah checks lulus
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

| Phase | PR      | Tier | File Tier 2 | Merge commit | Memicu deploy Production? | Deployment ID / waktu |
| ----- | ------- | ---- | ----------- | ------------ | ------------------------- | --------------------- |
| P1    | #205    | 1    | Tidak ada   | `230e7354`   | ya (Vercel auto-deploy)   | Merged 2026-12-16     |
| P2    | #207    | 1    | Tidak ada   | `ca4d25d8`   | ya (Vercel auto-deploy)   | Merged 2026-12-17     |
| P3    | #208    | 1    | Tidak ada   | `07dfd8b2`   | ya (Vercel auto-deploy)   | Merged 2026-12-17     |
| P4    | #209    | 1    | Tidak ada   | `41920983`   | ya (Vercel auto-deploy)   | Merged 2026-12-17     |
| P5    | #211    | 1    | Tidak ada   | `ac6e681f`   | ya (Vercel auto-deploy)   | Merged 2026-12-17     |
| Polish / Fix | #212, #214, #218, #219, #226, #227 | 1 | Tidak ada | `b317df21`..`75de06f0` | ya (Vercel auto-deploy) | CI `main` (`50039577612`) `SUCCESS` |

## 2. Verifikasi di environment target

| AC     | Environment          | Observasi / perintah                     | Level | Hasil   |
| ------ | -------------------- | ---------------------------------------- | ----- | ------- |
| AC-1.1 | Production / Preview | Verifikasi manual post-deploy di browser | E4    | Pending |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                            |
| ------------------ | -------------------------------------------------------------- |
| QA sign-off        | Menunggu verifikasi QA                                         |
| Keputusan rilis PO | Menunggu manual UAT & persetujuan G6 oleh Owner/PO (Phase 1–5 sudah ter-merge) |
| Gap yang diterima  | Belum ada                                                      |
| Rollback plan      | Revert PR Phase 1 di GitHub (`git revert`) tanpa dampak DB/API |

## 4. Metrik sukses (dari problem.md)

| Metrik                                       | Baseline            | Target                  | Hasil setelah rilis | Kapan diukur ulang       |
| -------------------------------------------- | ------------------- | ----------------------- | ------------------- | ------------------------ |
| Akses edit properti Feature & panel Rilis PO | Multi-klik / scroll | 1 klik di header & rail | Pending             | Setelah PR Phase 1 merge |

## 5. Checklist penutupan

- [ ] Report di `docs/reports/FEAT_PO_CLICKUP_FLOW_2026-12-16.md` memakai `AGENT_REPORT_TEMPLATE.md`
- [x] Stage Tracker di [README.md](README.md) diperbarui untuk Build/Test (G6 tetap menunggu Owner/PO)
- [x] `docs/features/FEATURE_CATALOG.md` diperbarui
- [x] SSoT/ADR terdampak sudah sesuai implementasi
- [ ] `TODO.md` → Done dan dipindah ke arsip (menunggu G6 UAT/Rilis PO)
- [ ] Follow-up/Bug tertaut, tidak dibiarkan di catatan bebas
