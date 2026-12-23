# ROLE-WORKLOAD — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

Merge ke `main` otomatis men-deploy Production (Vercel).

| Phase | PR                                                       | Tier | File Tier 2                    | Merge commit | Memicu deploy Production? | Deployment ID / waktu                              |
| ----- | -------------------------------------------------------- | ---- | ------------------------------ | ------------ | ------------------------- | -------------------------------------------------- |
| P1    | [#281](https://github.com/oneilreyand/qlickhub/pull/281) | 2    | Workflow, Policy Registry, ADR | `23fe7e6c`   | ya                        | GitHub deployment 8767985360, 2026-12-23 01:33 WIB |
| P2    | [#284](https://github.com/oneilreyand/qlickhub/pull/284) | 2    | Workflow, Policy Registry, ADR | `50b7eb1c`   | ya                        | GitHub deployment 8787430235, 2026-12-23 17:06 WIB |

## 2. Verifikasi di environment target

Setelah deploy, hanya membaca: buka Beban kerja, bandingkan angka satu orang dengan Beban kerja harian di Laporan
Sayanya, lalu periksa "Lihat kerjaan" untuk Subtask lama yang perlu ditutup, dibatalkan, atau dijadwalkan ulang.

**P1, 2026-12-23 01:33 WIB (E5, hanya data):** laporan akun Developer dibaca dari Production lewat MCP. Beban harian 22,
23, 24, 25, 28, dan 29 Des = 33, 117, 167, 317, 50, 50%, sama dengan hitungan rumus baru untuk jadwal akun itu.
Leader Hub di Production dan UAT Owner belum diperiksa.

**P2, 2026-12-23 17:10–17:12 WIB (E5, akun Owner, hanya baca):** Beban kerja, daftar per orang, Ikhtisar, dan Laporan
tim menampilkan orang, label, dan alasan yang sama: Developer 200% dan QA dengan review tertua 5 hari kerja, keduanya
"Perlu dibantu", sesuai hitungan sebelum rilis. Tampilan kartu dan tabel lebar terbaca. Satu selisih ditemukan: Laporan
tim masih memakai batas 90%, diperbaiki di [TEAM-REPORT-SAFE-LIMIT](../../plans/quick/TEAM-REPORT-SAFE-LIMIT.md). UAT
Owner belum.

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
