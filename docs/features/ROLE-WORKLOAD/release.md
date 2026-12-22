# ROLE-WORKLOAD — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

Merge ke `main` otomatis men-deploy Production (Vercel).

| Phase | PR                           | Tier | File Tier 2                    | Merge commit | Memicu deploy Production? | Deployment ID / waktu |
| ----- | ---------------------------- | ---- | ------------------------------ | ------------ | ------------------------- | --------------------- |
| P1    | `feat/role-workload-formula` | 2    | Workflow, Policy Registry, ADR | —            | ya                        | —                     |

## 2. Verifikasi di environment target

Setelah deploy, hanya membaca: buka Beban kerja, bandingkan angka satu orang dengan Beban kerja harian di Laporan
Sayanya, lalu periksa "Lihat kerjaan" untuk Subtask lama yang perlu ditutup, dibatalkan, atau dijadwalkan ulang.

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                         |
| ------------------ | ------------------------------------------- |
| QA sign-off        | Belum                                       |
| Keputusan rilis PO | Belum                                       |
| Gap yang diterima  | Belum ada yang disetujui                    |
| Rollback plan      | Revert PR; tidak ada migrasi atau data baru |

## 4. Metrik sukses (dari problem.md)

Diukur saat UAT Owner setelah P2, lalu ditinjau 4–6 minggu kemudian.

## 5. Checklist penutupan

- [ ] Report di `docs/reports/` memakai `AGENT_REPORT_TEMPLATE.md`
- [ ] Stage Tracker di [README.md](README.md) diperbarui
- [ ] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] SSoT/ADR terdampak sudah sesuai implementasi
- [ ] `TODO.md` → Done dan dipindah ke arsip
