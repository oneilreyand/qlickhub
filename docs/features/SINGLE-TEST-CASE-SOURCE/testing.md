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

| AC     | Bukti                                                                                                                                                                                | Level |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| AC-4.1 | `testCaseIntakeAndEvidence…`: QA dan PO mendapat 422 dan Test Case tetap draf; setelah AC dipetakan aktivasi berhasil. `QaSubtaskWorkView`, E2E D: tombol terkunci dengan alasan     | E3    |
| AC-4.2 | E2E D (desktop + mobile): pilih AC, lengkapi, simpan, aktifkan. `TestCasePages`: AC dipetakan di revisi draf terbaru. `TestCaseEditor`: AC aktif terkunci, field lain dapat disimpan | E3    |
| AC-4.3 | E2E D: deskripsi di halaman ubah; dilihat di 390, 768, dan 1280 px (tema gelap). Halaman uji memakai komponen yang sama, tanpa test khusus                                           | E3    |
| AC-4.4 | `QaSubtaskWorkView`: status memuat tanpa pesan kosong                                                                                                                                | E2    |

| Perintah                                                      | Hasil                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| Test Management API, PostgreSQL 16                            | 80/80                                                    |
| Suite web penuh                                               | 1184 lulus                                               |
| E2E `qa-test-case-sync-edit`, `qa-page-work`, `e2e-sdlc-flow` | 15 lulus, 1 dilewati (mobile `e2e-sdlc-flow`, disengaja) |

Test lama yang mengaktifkan Test Case tanpa AC diberi pemetaan AC karena aturannya berubah (ADR-057);
tidak ada pemeriksaan yang dihapus. Suite API dan E2E penuh menunggu CI.
