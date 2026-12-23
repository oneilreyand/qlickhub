# ROLE-REPORTS — Tahap 6: Release & Close

**Status:** Belum mulai
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003

## 1. Merge dan deploy

Merge ke `main` otomatis men-deploy Production (Vercel).

| Phase | PR                                                       | Tier | File Tier 2                    | Merge commit | Memicu deploy Production? | Deployment ID / waktu                              |
| ----- | -------------------------------------------------------- | ---- | ------------------------------ | ------------ | ------------------------- | -------------------------------------------------- |
| P1    | [#276](https://github.com/oneilreyand/qlickhub/pull/276) | 2    | Workflow, Policy Registry, ADR | `66b09369`   | ya                        | GitHub deployment 8759406967, 2026-12-22 20:25 WIB |
| P2a   | [#278](https://github.com/oneilreyand/qlickhub/pull/278) | 2    | Workflow, ADR                  | `5b3a2eca`   | ya                        | Merge 2026-12-22 23:03 WIB; deployment belum dicek |
| P2b   | [#282](https://github.com/oneilreyand/qlickhub/pull/282) | 2    | Workflow, Policy Registry      | `52e6c4cd`   | ya                        | GitHub deployment 8781059061, 2026-12-23 11:51 WIB |

## 2. Verifikasi di environment target

Setelah deploy: buka Laporan Saya dengan akun Developer, QA, dan PO; bandingkan "Giliran kamu" dengan Tugas
Saya; pastikan Subtask yang sedang direview tidak tertulis Telat. Hanya membaca, tanpa mengubah data.

**P1, 2026-12-22 20:26 WIB (E5, hanya data):** laporan akun Developer dibaca dari Production lewat MCP. Subtask
bertenggat 20 Des yang dikirim 18 Des sekarang "Menunggu orang lain"; sebelum rilis tertulis Telat 2 hari.
Halaman di browser, akun QA, dan akun PO belum diperiksa di Production.

**P2b, 2026-12-23 17:11 WIB (E5, akun Owner, hanya baca):** Laporan tim menampilkan 3 Subtask menunggu review QA, paling
lama 5 hari kerja, dan pecahan Developer/QA. Persentase tepat waktu belum bisa dibandingkan, karena belum ada Subtask
yang dinilai di minggu dan bulan itu. Menu Laporan Saya tidak tampil untuk Owner (P2a).

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                         |
| ------------------ | ------------------------------------------- |
| QA sign-off        | Belum                                       |
| Keputusan rilis PO | Belum                                       |
| Gap yang diterima  | Belum ada yang disetujui                    |
| Rollback plan      | Revert PR; tidak ada migrasi atau data baru |

## 4. Metrik sukses (dari problem.md)

Diukur ulang dua minggu setelah rilis P1 bersama Developer, QA, dan PO.

## 5. Checklist penutupan

- [ ] Report di `docs/reports/` memakai `AGENT_REPORT_TEMPLATE.md`
- [ ] Stage Tracker di [README.md](README.md) diperbarui
- [ ] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] SSoT/ADR terdampak sudah sesuai implementasi
- [ ] `TODO.md` → Done dan dipindah ke arsip
