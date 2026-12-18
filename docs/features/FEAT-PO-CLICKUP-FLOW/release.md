# FEAT-PO-CLICKUP-FLOW — Tahap 6: Release & Close

**Status:** Selesai
**Gerbang:** G6 — disetujui Owner (`ok jalankan`, 2026-12-18) pasca-UAT Production E4 & CI `main` hijau (`7d80d826`)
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
| Atomic & UI Fix | #229, #234, #237 | 1 | Tidak ada | `bd1d91d8`, `5c0941a0`, `7d80d826` | ya (Vercel auto-deploy) | CI `50082995725`, `50098321413`, `50103521233` `SUCCESS`; Vercel Prod `8639110477` |

## 2. Verifikasi di environment target

| AC | Environment | Observasi / perintah | Level | Hasil |
| --- | --- | --- | --- | --- |
| AC-1.1..AC-5.1 | Production (`https://qlickhub.vercel.app`, `5c0941a0`) | Read-Only UAT Browser (`Owner / essential`, `1280×800`, `768×1024`, `375×812`, Dark/Light): [Laporan UAT E4 2026-12-17](../../reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md) | E4 | Lulus (gap `/work?tab=overview` redirect ke `/leader-hub` bagi Owner) |

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                            |
| ------------------ | -------------------------------------------------------------- |
| QA sign-off | CI `main` (`50105888067`) `verify` + `e2e` `SUCCESS` & UAT Production E4 [FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md](../../reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md) |
| Keputusan rilis PO | Selesai — Disetujui Owner (`ok jalankan`, 2026-12-18) pasca-deploy Production (`7d80d826`) |
| Gap yang diterima | `/work?tab=overview` (`Feature Prioritas Aktif`) otomatis redirect ke `/leader-hub` pada akun Owner (`UX-OWNER-NAV`); teruji unit + E2E PO (`ux-owner-nav.spec.ts`) |
| Rollback plan | Revert commit PR di GitHub (`git revert`) tanpa dampak skema DB atau endpoint API |

## 4. Metrik sukses (dari problem.md)

| Metrik | Baseline | Target | Hasil setelah rilis | Kapan diukur ulang |
| --- | --- | --- | --- | --- |
| Akses edit properti Feature & panel Rilis PO | Multi-klik / scroll | 1 klik di header & rail | `FeaturePropertiesBar` (pil `34px`) + `FeatureContextRail` 3 tab langsung aktif di header & rail Production | Terverifikasi 2026-12-17 |

## 5. Checklist penutupan

- [x] Report E4 tercatat di [FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md](../../reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md) memakai `AGENT_REPORT_TEMPLATE.md`
- [x] Stage Tracker di [README.md](README.md) diperbarui ke `Selesai` (G5 & G6)
- [x] `docs/features/FEATURE_CATALOG.md` diperbarui
- [x] SSoT/ADR terdampak sudah sesuai implementasi
- [x] `TODO.md` → Done dan dipindah ke arsip [TODO_COMPLETED_2026-12-18.md](../../archive/TODO_COMPLETED_2026-12-18.md)
- [x] Follow-up UI (#229, #234, #237) tertaut & selesai tanpa regresi terbuka
