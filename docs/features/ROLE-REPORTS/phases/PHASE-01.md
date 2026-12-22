# ROLE-REPORTS — Tahap 4: Build Phase 01 — Laporan Saya per peran

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1–AC-1.4, AC-2.1–AC-2.4, AC-3.1–AC-3.3, AC-4.1–AC-4.3
**Applicable Policy IDs:** AI-009, AI-013, AI-014, FLOW-013, AUTH-013, QA-004, DATA-005

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P1-BE-1, P1-BE-2, P1-FE-1, P1-QA-1                                                                                                                                                                                                                                |
| Branch / baseline commit         | `feat/role-reports` @ `471b4285`                                                                                                                                                                                                                                  |
| File/path yang diizinkan         | `packages/contracts/src/myWorkReport.ts`, `apps/api/src/modules/myWork/**`, ekspor `plannerBuckets`, `apps/web/src/features/myWork/**`, `organisms/myWorkReport/**`, `MyWorkReportPage.tsx`, Galeri, label Kembali di halaman kerja, E2E laporan, dokumen terkait |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch dan PR oleh Claude (disetujui Owner melalui chat, 2026-12-22) → merge oleh Owner                                                                                                                                               |
| Pemeriksaan yang akan dijalankan | unit, integration PostgreSQL, Vitest, E2E browser, cek visual, `npm run validate`                                                                                                                                                                                 |
| Risiko & recovery                | revert PR; tanpa migrasi                                                                                                                                                                                                                                          |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                                                                                                                                  |
| Disetujui                        | Owner melalui chat, 2026-12-22 — "bisa kita update laporan saya per role ubah uinya sesuai dengan gambar uinya"                                                                                                                                                   |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                             | Ringkasan                                                                                                                                                                                                         | Commit       |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P1-BE-1 | `myWorkReport.ts`, `workReportRules.ts`, `workReport.ts`                                                                                                                                 | Ketepatan per jenis kerjaan, kategori `waiting_on_others`, lingkup Planner, kolom CSV "Dikirim ke QA", hari libur di beban                                                                                        | PR phase ini |
| P1-BE-2 | `roleSections/*`, `featureFacts.ts`, `workQueueService.ts` (ekspor)                                                                                                                      | Bagian Developer, QA, dan Planner; penahan sign-off dengan query kumpulan                                                                                                                                         | PR phase ini |
| P1-FE-1 | `features/myWork/*`, `organisms/myWorkReport/*`, `MyWorkReportPage.tsx`, `useMediaQuery.ts`, `ProgressBar`                                                                               | Halaman per peran, tab, lipatan, daftar di balik angka; `PunctualitySummaryGrid` dan `AttentionList` dihapus karena digantikan; Workspace aktif mengikuti baris yang dibuka; tombol Kembali menyebut Laporan Saya | PR phase ini |
| P1-QA-1 | `roleSectionsIntegration.test.ts`, `workReportRules.test.ts`, `mapRoleSection.test.ts`, `MyWorkReportView.test.tsx`, `WorkItemsTable.test.tsx`, `MyWorkReportPage.test.tsx`, E2E H09/H10 | Lihat [testing.md](../testing.md)                                                                                                                                                                                 | PR phase ini |
| SSoT    | ADR-055, Workflow, Policy Registry, UI Design System                                                                                                                                     | `FLOW-013`                                                                                                                                                                                                        | PR phase ini |

## 3. Pemeriksaan yang dijalankan

Hasil dan angka ada di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                         | Alasan                                                                                | Masih dalam scope? | Persetujuan baru?                     |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------ | ------------------------------------- |
| Kartu review tambahan di Tugas Saya QA (K5) tidak dibuat        | QA mereview dari Subtask QA miliknya; kartu yang ada sudah membuka halaman itu        | Ya                 | Tidak                                 |
| Lingkup Planner menjadi semua Feature di Workspace-nya          | Kartu, tabel, dan CSV harus menghitung hal yang sama                                  | Ya                 | Dikonfirmasi Owner lewat PR (ADR-055) |
| Harapan header CSV di `workReportApiIntegration` diubah         | Kolom "Dikirim ke QA" ditambahkan karena ketepatan Developer dinilai dari tanggal itu | Ya                 | Tidak                                 |
| Daftar menggantikan tabel sampai 1179 px                        | Dengan Sidebar, tabel enam kolom terpotong di 768–1100 px                             | Ya                 | Tidak                                 |
| Laporan Saya dan Leader Hub bisa berbeda angka Telat sampai P2b | P2b dipisah agar PR ini bisa diuji sendiri                                            | Ya                 | Tidak                                 |

## 5. Hasil

- PR: Tier 2 — `docs/2_WORKFLOW_AND_ROLES.md`, `docs/POLICY_REGISTRY.md`, `docs/adr/**`; tanpa migrasi.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
