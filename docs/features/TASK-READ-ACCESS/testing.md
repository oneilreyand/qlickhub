# TASK-READ-ACCESS — Tahap 5: Test & Review

**Status:** Berjalan
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, AUTH-013

**Test Case:** AKS-01, AKS-02, AKS-03, AKS-04, AKS-05, AKS-06, AKS-07, AKS-14, AKS-15, AKS-16, AKS-17, AKS-18, AKS-19, AKS-20, AKS-21, AKS-22, AKS-23, AKS-26

## 1. Matriks AC → bukti

| AC                | Bukti                                                                                                                                                                                                                         | Level | Status      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------- |
| AC-1              | `taskReadAccessIntegration.test.ts`: dev/qa tanpa akses → 403 `FORBIDDEN` pada enam route, untuk Feature dan Subtask                                                                                                          | E3    | Lulus lokal |
| AC-2              | Test yang sama: pemegang Subtask → 200 pada Feature dan Subtask saudara; isi tautan terbaca                                                                                                                                   | E3    | Lulus lokal |
| AC-3              | Test yang sama: PO dan pelapor → 200                                                                                                                                                                                          | E3    | Lulus lokal |
| AC-4              | Test yang sama: GET comments 403 untuk Dev/QA tanpa akses, 200 untuk PO dan pemegang Subtask; `taskDiscussionApi.test.ts` 7/7 tetap lulus                                                                                     | E3    | Lulus lokal |
| AC-5              | Test yang sama: task di luar Workspace → 404; `taskLinksIntegration.test.ts` tetap lulus                                                                                                                                      | E3    | Lulus lokal |
| AC-6              | Test yang sama: tujuh route Phase 2 pada Feature → 403 tanpa akses, 200 untuk PO dan pemegang Subtask; developer-readiness dan qa-workflow-summary pada Subtask QA                                                            | E3    | Lulus lokal |
| AC-7 sampai AC-13 | `featureContentAccessIntegration.test.ts`, 15 test: 14 di antaranya gagal di `b00d05a5` dan lulus sesudah perubahan. Isi Feature A diberi penanda; orang luar tidak boleh menerimanya, orang terkait dan PO harus menerimanya | E3    | Lulus lokal |

## 2. Outcome pemeriksaan

PostgreSQL 16 disposable, 81 migrasi kanonikal, Node 22 (repo menetapkan Node 24; CI menjadi bukti
pada versi yang benar). Perintah dan hitungan lulus/gagal dicatat pada deskripsi PR Phase 1.
Fixture `taskLinksIntegration.test.ts` diubah: QA kini memegang Subtask QA, karena ekspektasi lama
"QA mana pun membaca tautan" bertentangan dengan `AUTH-013` yang disetujui Owner.

**Phase 3 (2026-12-31, Node 24, PostgreSQL 16):** API 1.051 test: 1.050 lulus bersama, dan satu
(`dataApiLockdownMigration`, gangguan lama karena dua test berebut tabel sementara) lulus saat dijalankan sendiri. Sapuan sekali jalan atas 92 endpoint baca tidak
menemukan isi Feature A pada Developer atau QA di luar Feature; data uji itu tidak memuat Bug dan Rilis.
Browser: 141 skenario, satu dilewati. Dua gagal pada percobaan pertama karena batas tunggu 5 detik saat server
baru menyala, lalu lulus saat diulang. Test lama yang menganggap semua anggota boleh membaca diperbarui mengikuti K6: orang di
luar Feature kini diharapkan 403, dan pembaca yang sah diberi Subtask atau memakai PO.

## 3. Bukti UI (bila UI berubah)

Tidak ada perubahan UI.

## 4. Quality review (AI-010)

- Reuse: aturan `assertCanAccessTask` dipakai ulang; duplikasi query di `getTaskImpl` dihapus.
- Perilaku tumpang tindih: `testManagementService.getTaskTestExecutions` kini memakai
  `assertTaskAccessForActor`; tidak ada turunan aturan kedua yang tersisa.
- Kode usang: tidak ada yang ditemukan pada file yang disentuh.
- Dokumentasi: ADR-043, `AUTH-013`, Architecture §5, folder ini.

## 5. Hasil verifier

Belum ada verifier independen. Smoke Production (akun QA tanpa penugasan menerima 403 pada route
Phase 1) dijalankan setelah merge.
