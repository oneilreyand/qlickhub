# ROLE-WORKLOAD — Tahap 4: Build Phase 02 — Beban kerja per peran

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-2.1–AC-2.3
**Applicable Policy IDs:** AI-009, AI-013, AI-014, FLOW-011, FLOW-013, AUTH-011, DATA-005

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P2-BE-1, P2-FE-1                                                                                                                                                          |
| Branch / baseline commit         | `feat/role-workload-labels` @ `23fe7e6c`                                                                                                                                  |
| File/path yang diizinkan         | `packages/contracts`, `modules/leader`, `modules/myWork`, `organisms/leaderHub`, `organisms/myWorkReport`, `features/leader`, `features/myWork`, test dan dokumen terkait |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch dan PR → merge oleh Owner                                                                                                              |
| Pemeriksaan yang akan dijalankan | unit, integration PostgreSQL, Vitest, cek browser, `npm run validate`                                                                                                     |
| Risiko & recovery                | Label baru untuk semua orang; persen orang yang Subtasknya dikembalikan turun; revert PR; tanpa migrasi                                                                   |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                                          |
| Disetujui                        | Owner melalui chat, 2026-12-23 07:29 WIB: "ok kerjakan" atas pertanyaan apakah gambar P2 disetujui                                                                        |

## 2. Log perubahan

| Task    | File berubah                                                                                                                        | Ringkasan                                                                                                     | Commit       |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------ |
| P2-BE-1 | `loadStatus.ts` (baru)                                                                                                              | Label dan alasannya; batas 80%, 60%, dan 2 hari kerja di `packages/contracts`                                 | PR phase ini |
| P2-BE-1 | `personQueues.ts` (baru)                                                                                                            | Bug, Subtask dikembalikan, review, retest, dan uji ulang; satu query per jenis untuk seluruh tim              | PR phase ini |
| P2-BE-1 | `loadRules.ts`, `teamLoad.ts`, `workload.ts`, `leaderPipeline.ts`, `workReport.ts`                                                  | Subtask yang dikembalikan keluar dari persen; poin per Workspace; label yang sama di Beban kerja dan Ikhtisar | PR phase ini |
| P2-BE-1 | `workingDays.ts`                                                                                                                    | Pembentuk tanggal dipakai ulang; tanpa ini umur ribuan baris memakan sepertiga detik                          | PR phase ini |
| P2-FE-1 | `LeaderWorkloadView.tsx`, `WorkloadGroup.tsx`, `WorkloadMemberDialog.tsx`, `LoadMeter.tsx`, `LoadStatusChip.tsx`, `workloadText.ts` | Tabel per peran, kartu per orang di layar sempit, daftar di balik setiap angka                                | PR phase ini |
| P2-FE-1 | `TeamLoadPanel.tsx`, `LeaderHubSummaryView.tsx`, `LeaderSummaryTab.tsx`                                                             | Panel Ikhtisar dengan garis batas aman dan "Perlu dibantu"                                                    | PR phase ini |
| P2-FE-1 | `mapMyWorkReport.ts`, `DailyLoadChart.tsx`                                                                                          | Laporan Saya menyebut Subtask yang dikembalikan dan tidak dihitung                                            | PR phase ini |
| SSoT    | ADR-056, `FLOW-011`, `FLOW-013`, Workflow "Kesehatan Feature" dan "Laporan Saya"                                                    | Arti label dan isi antrean                                                                                    | PR phase ini |

## 3. Pemeriksaan yang dijalankan

Hasil dan angka ada di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                                           | Alasan                                                                                              | Masih dalam scope? | Persetujuan baru?           |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------ | --------------------------- |
| Label Cuti, tidak ada di gambar                                                   | Orang yang cuti sepanjang sisa minggu bebannya 0%; tanpa label ini ia terlihat Aman dan punya ruang | Ya                 | Dikonfirmasi Owner lewat PR |
| Kelompok "PO, Owner, dan Admin yang memegang Subtask", tidak ada di gambar        | Mereka sudah tampil sejak P1 bila memegang Subtask, dan tidak boleh hilang dari layar               | Ya                 | Dikonfirmasi Owner lewat PR |
| Klik nama membuka jendela, belum halaman                                          | Halaman Detail per orang adalah P2b                                                                 | Ya                 | Tidak                       |
| Saringan spesialisasi dan jumlah minggu ada di dalam tab, bukan di kepala halaman | Keduanya hanya berlaku untuk tab ini                                                                | Ya                 | Tidak                       |
| Review dibandingkan dengan Laporan Saya, bukan Tugas Saya                         | Tugas Saya QA menampilkan Subtask QA-nya, bukan setiap Subtask Developer yang menunggu review       | Ya                 | Tidak                       |
| "Dalam batas aman", di gambar "Di bawah batas aman"                               | Beban yang tepat 80% atau 60% masih Aman                                                            | Ya                 | Tidak                       |

## 5. Hasil

- PR: Tier 2 — `docs/2_WORKFLOW_AND_ROLES.md`, `docs/POLICY_REGISTRY.md`, `docs/adr/**`; tanpa migrasi.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
