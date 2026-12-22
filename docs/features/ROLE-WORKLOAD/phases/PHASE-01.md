# ROLE-WORKLOAD — Tahap 4: Build Phase 01 — Rumus benar di semua layar

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1–AC-1.8
**Applicable Policy IDs:** AI-009, AI-013, AI-014, FLOW-011, FLOW-013

## 1. Approval Window

| Item                             | Isi                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task ID                          | P1-BE-1, P1-BE-2, P1-FE-1                                                                                                                                    |
| Branch / baseline commit         | `feat/role-workload-formula` @ `8885684b`                                                                                                                    |
| File/path yang diizinkan         | `packages/contracts`, `modules/myWork`, `modules/leader`, `developerReadiness.ts`, `organisms/leaderHub`, `organisms/myWorkReport`, test dan dokumen terkait |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch dan PR → merge oleh Owner                                                                                                 |
| Pemeriksaan yang akan dijalankan | unit, integration PostgreSQL, Vitest, cek browser, `npm run validate`                                                                                        |
| Risiko & recovery                | Angka semua orang berubah; revert PR; tanpa migrasi                                                                                                          |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                             |
| Disetujui                        | Owner melalui chat, 2026-12-22 23:31 WIB: "ok setuju"                                                                                                        |

## 2. Log perubahan

| Task    | File berubah                                                                                                                     | Ringkasan                                                                                 | Commit       |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------ |
| P1-BE-1 | `loadRules.ts` (baru), `workReportRules.ts`                                                                                      | Aturan beban dipindah ke satu file dan diganti sesuai ADR-056                             | PR phase ini |
| P1-BE-2 | `teamLoad.ts`, `workload.ts`, `leaderPipeline.ts`, `teamReport.ts`, `leaderService.ts`, `workReport.ts`, `developerReadiness.ts` | Semua layar memakai aturan itu; data tim dimuat sekali untuk semua minggu                 | PR phase ini |
| P1-FE-1 | `LeaderWorkloadView.tsx`, `TeamLoadPanel.tsx`, `DailyLoadChart.tsx`, `mapMyWorkReport.ts`                                        | Keterangan rumus, jumlah yang menunggu Developer, tanda lewat tenggat, keterangan rencana | PR phase ini |
| SSoT    | ADR-056, `FLOW-011`, `FLOW-013`, Workflow "Laporan Saya" dan "Kesehatan Feature"                                                 | Aturan baru; bukti merge ROLE-REPORTS P2a ikut dicatat                                    | PR phase ini |

## 3. Pemeriksaan yang dijalankan

Hasil dan angka ada di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                                                     | Alasan                                                                                                           | Masih dalam scope? | Persetujuan baru?           |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------- |
| Subtask yang dikembalikan QA masih dihitung sampai P2                                       | Bagian "Perbaikan" baru ada di P2; tanpa ini kerjaannya hilang dari layar                                        | Ya                 | Dikonfirmasi Owner lewat PR |
| Pada akhir pekan dan hari libur penutup minggu, "minggu ini" adalah minggu kerja berikutnya | Akibat W1: kapasitas yang tersisa nol, jadi tidak ada yang bisa dibagi                                           | Ya                 | Dikonfirmasi Owner lewat PR |
| Tanggal mulai berlaku rumus tidak ditulis di layar                                          | Minggu yang sudah lewat tetap menampilkan rencana seperti sebelumnya, jadi tidak ada dua rumus yang dibandingkan | Ya                 | Tidak                       |

## 5. Hasil

- PR: Tier 2 — `docs/2_WORKFLOW_AND_ROLES.md`, `docs/POLICY_REGISTRY.md`, `docs/adr/**`; tanpa migrasi.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
