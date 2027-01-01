# WORK-MUTATION-ROLES — Tahap 5: Test & Review

**Status:** Belum mulai (pemeriksaan pelaksana selesai; verifier independen belum)
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, AUTH-003, AUTH-021, AUTH-022, FLOW-014

**Test Case:** AKS-08, AKS-09, AKS-10, AKS-11, AKS-12, AKS-13, AKS-24, AKS-25, KRJ-01, KRJ-02, KRJ-03, KRJ-04, KRJ-05, KRJ-06, KRJ-07, KRJ-08, KRJ-09, KRJ-10, TCD-01, TCD-02, TCD-03

## 1. Matriks AC → bukti

| AC          | Bukti tercapai | Test                                                                               |
| ----------- | -------------- | ---------------------------------------------------------------------------------- |
| AC-1–AC-3   | E3             | `workMutationRolesIntegration`, `taskPolicy`, `taskStateMachine`                   |
| AC-4–AC-6   | E3             | `workMutationRolesIntegration`, `subtaskApi`, `SubtaskAccordionItemAssignment`     |
| AC-7, AC-8  | E3, E4 lokal   | `workMutationRolesIntegration`, `MemberAccessCellModal`, E2E `work-mutation-roles` |
| AC-9, AC-10 | E3             | `workMutationRolesIntegration`                                                     |

## 2. Outcome pemeriksaan

Salinan lokal terpisah, PostgreSQL 16, 31 Desember 2026.

| Perintah / observasi                                                      | Pass / fail / skip | Outcome                                                   |
| ------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------- |
| Test API baru pada baseline `27b8d4c6`                                    | 0 / 15 / 0         | gagal, sesuai harapan: celah terbukti sebelum kode diubah |
| Test yang sama sesudah perubahan, ditambah izin lama tanpa tanggal (AC-9) | 16 / 0 / 0         | sukses                                                    |
| Suite API penuh, dijalankan dalam delapan bagian, ditambah test baru      | 1.068 / 0 / 0      | sukses                                                    |
| Suite web penuh                                                           | 1.240 / 0 / 0      | sukses                                                    |
| Suite contracts                                                           | 146 / 0 / 0        | sukses                                                    |
| E2E semua spec, desktop dan ponsel, dalam lima bagian, ditambah spec baru | 143 / 0 / 1        | sukses                                                    |
| `npm run validate`                                                        | exit 0             | sukses; 21 peringatan lint, tidak ada galat               |

Test AC-9 tentang izin lama ditambahkan sesudah kode ditulis, jadi tidak dibuktikan gagal pada baseline.

Test lama yang berubah karena policy berubah, bukan dilemahkan: persiapan yang membuat Subtask langsung
selesai kini mengubah statusnya di database; QA yang meninjau kini memegang Subtask QA di Feature itu;
penolakan bagi QA di luar Feature dan bagi Planner di luar peninjauan ditambahkan.

## 3. Bukti UI

Dialog akses anggota pada ponsel dan daftar Subtask pada desktop diperiksa lewat tangkapan layar E2E, tema gelap.

## 4. Yang belum diuji

- Production.
- Tool MCP untuk setiap aturan baru: service-nya sama, tetapi hanya sebagian dites lewat MCP.
- Pembaca layar dan perangkat fisik.

## 5. Hasil verifier

Belum ada. Pemeriksaan di atas dilakukan pelaksana dan bukan verifikasi independen.
