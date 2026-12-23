# SINGLE-TEST-CASE-SOURCE — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, SDLC-001, QA-001, QA-002

Database: PostgreSQL 16 sekali pakai, `qa_management_test` dibuat kosong lalu `db:migrate:test`. Node 22.24 (repo meminta Node 24; CI memakai versi repo).

## 1. AC → bukti

| AC             | Bukti                                                                                                                                                    | Level |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| AC-1.1         | `traceabilityApiIntegration`: tiga route tulis menjawab 404, data lama tidak berubah                                                                     | E3    |
| AC-1.2         | `mcpP13b…`: dua tool tidak muncul untuk Owner, PO, QA, Developer                                                                                         | E3    |
| AC-2.1         | `traceabilityApiIntegration`, `deliveryTraceApiIntegration`, `deliveryTraceSummaryBatch…`, `deliveryTraceVersioned…`: baris lama dan draf tidak dihitung | E3    |
| AC-2.2         | `traceabilityApiIntegration`: Test Case bersama dihitung sekali                                                                                          | E3    |
| AC-3.1, AC-3.2 | `lateRequirementTestCaseMigration` 3/3 di database terpisah                                                                                              | E3    |

## 2. Outcome pemeriksaan

| Perintah                                        | Hasil                                         | Tindak lanjut                                                                                                 |
| ----------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Suite API penuh                                 | 987 lulus, 6 gagal                            | Keenamnya mengunci jumlah tool MCP lama (118/91/102); diperbarui ke 116/89/100 karena dua tool memang dihapus |
| Test MCP dan database, 3 kali setelah perbaikan | 121/121 setiap kali                           | —                                                                                                             |
| Test kontrak                                    | 141 lulus, 5 gagal; setelah perbaikan 146/146 | Jumlah aturan tulis 69 menjadi 67                                                                             |
| Suite web (`vitest run`)                        | 1.173/1.173                                   | —                                                                                                             |
| `npm run validate`                              | exit 0                                        | Hanya warning hooks yang sudah ada                                                                            |
| Seed lokal di database terpisah                 | 6 draf, 0 baris lama                          | —                                                                                                             |

Saat dua suite berjalan bersamaan pada database yang sama, `dataApiLockdownMigration` gagal sekali. Test
itu membuat tabel uji sementara; ia lulus di suite penuh dan di tiga pengulangan. Migrasi 112 tidak
membuat tabel.

E2E browser tidak dijalankan lokal; menunggu CI.

## 3. Quality review (AI-010)

- Reuse: empat pembacaan memakai aturan status yang sama; tidak ada rumus baru.
- Kode usang: route, service, skema, tool, dan pemanggil web lama dihapus. `QaTraceabilityMatrix` dan `TaskReportDashboard` tidak dipasang di halaman mana pun; dibiarkan sebagai tindak lanjut terpisah.
- Test: test yang membuktikan jalur tulis lama diganti dengan test bahwa jalur itu tidak ada.
- Verifier independen: belum — menunggu CI dan review Owner pada PR.

## 4. Phase 2

| AC     | Bukti                                                                                                                                                                            | Level |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| AC-4.1 | `testCaseIntakeAndEvidence…`: QA dan PO mendapat 422 dan Test Case tetap draf; setelah AC dipetakan aktivasi berhasil. `QaSubtaskWorkView`, E2E D: tombol terkunci dengan alasan | E3    |
| AC-4.2 | E2E D (desktop + mobile): pilih AC, lengkapi, simpan, aktifkan. `TestCaseEditPage`: AC dipetakan di revisi draf. `TestCaseEditor`: AC aktif terkunci, field lain dapat disimpan  | E3    |
| AC-4.3 | E2E D dan `TestCaseEditor`: catatan tampil dan dapat diubah di halaman ubah. `TestCaseRunView`: catatan tampil di halaman uji                                                    | E3    |
| AC-4.4 | `QaSubtaskWorkView`: status memuat tanpa pesan kosong                                                                                                                            | E2    |

| Perintah                                                        | Hasil       |
| --------------------------------------------------------------- | ----------- |
| Test Management API, PostgreSQL 16                              | 80/80       |
| Suite web penuh, sebelum test catatan halaman uji ditambahkan   | 1.194 lulus |
| Suite komponen `myTasks` dan halaman, sesudahnya                | 240 lulus   |
| E2E `qa-test-case-sync-edit`, `qa-page-work` (desktop + mobile) | 20/20       |

Hasil di atas dari gabungan dengan PR #285 (TEST-CASE-DRAFT-AC).

Test lama yang mengaktifkan Test Case tanpa AC diberi pemetaan AC karena aturannya berubah (ADR-057);
tidak ada pemeriksaan yang dihapus. Suite API dan E2E penuh menunggu CI.

## 5. Phase 3

| AC     | Bukti                                                                                                                                                                                                                                                          | Level |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| AC-5.1 | `testCaseIntakeAndEvidence…`: PO mendapat 403 di pratinjau, Google Sheets, koreksi baris, dan simpan (dua mode), dan sesi impor tidak berubah. `testManagementPolicy`: Owner, Admin, Developer, dan Support ditolak; riwayat tetap terbaca Planner             | E3    |
| AC-5.2 | `qaDeskBackendB1…`: draf dengan `qaSubtaskId`, permintaan langsung aktif 403 tanpa baris tersimpan. `testCaseImportRequirementScope…`, `mcpP8b…`, `mcpP14…`, E2E `qa-page-work` D (desktop + mobile): hasil impor tampil sebagai draf dengan Aktifkan terkunci | E3    |
| AC-5.3 | `testCaseImportUpdate…`: draf, aktif belum dijalankan, aktif sudah dijalankan, dan arsip. `qaDeskBackendB1…` D5: revisi baru membuat Result lama tidak memenuhi gate                                                                                           | E3    |
| AC-5.4 | `testCaseImportUpdate…`: baris sama dilewati, sel kosong, baris ditolak sendirian. `TestCaseImportWizardModal`: keterangan mode perbarui                                                                                                                       | E3    |

| Perintah                                                                         | Hasil                                                    |
| -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Suite API penuh, PostgreSQL 16                                                   | 1.024 lulus, 1 gagal                                     |
| Suite web penuh                                                                  | 1.202 lulus                                              |
| E2E `qa-test-case-sync-edit`, `qa-page-work`, `e2e-sdlc-flow` (desktop + mobile) | 21 lulus, 1 dilewati (mobile `e2e-sdlc-flow`, disengaja) |

Satu kegagalan itu `dataApiLockdownMigration`: tabel sementara `requirement_code_renames` tertinggal di database lokal
dari run yang terpotong. Di database baru dengan migrasi lengkap, test itu lulus 2/2.

Wizard dilihat di 390, 768, dan 1280 px, tema gelap. Belum: tema terang dan akun QA di Production.

Test lama yang berubah: impor sebagai PO menjadi impor sebagai QA, dan Test Case yang tadinya langsung aktif
kini dipetakan AC-nya lalu diaktifkan. Pemeriksaan lain di test itu dipertahankan. Test "QA cannot commit a
planner-owned import session" diganti, karena Planner tidak lagi bisa punya sesi impor.
