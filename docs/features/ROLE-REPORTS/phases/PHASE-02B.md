# ROLE-REPORTS — Tahap 4: Build Phase 02b — Tepat waktu yang sama di Leader Hub

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-5.1
**Applicable Policy IDs:** AI-009, AI-013, AI-014, FLOW-011, FLOW-013, DATA-005

## 1. Approval Window

| Item                             | Isi                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P2b-BE-1, P2b-FE-1                                                                                                                  |
| Branch / baseline commit         | `feat/role-reports-leader-punctuality` @ `23fe7e6c`                                                                                 |
| File/path yang diizinkan         | `packages/contracts/src/leaderPipeline.ts`, `modules/leader/`, `organisms/leaderHub/`, `features/leader/`, test dan dokumen terkait |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch dan PR → merge oleh Owner                                                                        |
| Pemeriksaan yang akan dijalankan | unit, integration PostgreSQL, Vitest, cek browser, `npm run validate`                                                               |
| Risiko & recovery                | Persentase tepat waktu berubah, termasuk periode lalu; revert PR; tanpa migrasi                                                     |
| Masa berlaku                     | sampai PR dibuat                                                                                                                    |
| Disetujui                        | Bagian dari G3 2026-12-22 (K1–K3, K8). Owner melalui chat, 2026-12-23 07:29 WIB: "ok kerjakan"                                      |

## 2. Log perubahan

| Task     | File berubah                                                            | Ringkasan                                                                             | Commit       |
| -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------ |
| P2b-BE-1 | `onTime.ts` (baru), `teamReport.ts`, `flowMetrics.ts`                   | Tepat waktu memakai `classifyPunctuality`, per kelompok Developer dan QA              | PR phase ini |
| P2b-BE-1 | `waitingReview.ts` (baru)                                               | Subtask yang menunggu review QA dan umurnya dalam hari kerja, juga untuk periode lalu | PR phase ini |
| P2b-BE-1 | `leaderPipelineRules.ts`, `leaderPipeline.ts`                           | Alasan `subtask_waiting`; tanggal di alasan ditulis "18 Des"                          | PR phase ini |
| P2b-FE-1 | `LeaderTeamReportView.tsx`, `teamReportText.ts`, `FlowMetricsPanel.tsx` | Panel "Subtask selesai tepat waktu", kartu "Menunggu review QA", rincian per kelompok | PR phase ini |
| SSoT     | `FLOW-011`, Workflow "Kesehatan Feature"                                | Aturan Leader Hub; bukti rilis P2a dan ROLE-WORKLOAD P1 ikut dicatat                  | PR phase ini |

## 3. Pemeriksaan yang dijalankan

Hasil dan angka ada di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                              | Alasan                                                                 | Masih dalam scope? | Persetujuan baru? |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ | ----------------- |
| "Perlu tindakanmu" tidak ikut                        | Dipindah ke ROLE-WORKLOAD P3, sesuai rencana yang disetujui 2026-12-22 | Ya                 | Tidak             |
| Kartu "Subtask selesai" menjadi "Menunggu review QA" | Mengikuti gambar Laporan tim; jumlah selesai ada di panel di bawahnya  | Ya                 | Tidak             |

## 5. Hasil

- PR: Tier 2 — `docs/2_WORKFLOW_AND_ROLES.md`, `docs/POLICY_REGISTRY.md`; tanpa migrasi.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
