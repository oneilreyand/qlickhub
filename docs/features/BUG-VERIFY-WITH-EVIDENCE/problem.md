# BUG-VERIFY-WITH-EVIDENCE — Tahap 0: Problem Statement

**Status:** Menunggu persetujuan
**Gerbang:** G0 — disetujui oleh Owner saat PR rencana ini di-merge
**Applicable Policy IDs:** SDLC-001, QA-008, QA-011, RELEASE-001

## 1. Masalah

Bug yang tidak berasal dari hasil uji tidak pernah bisa menjadi "Terverifikasi". Developer sudah
memperbaikinya, tetapi QA tidak punya cara mencatat bahwa perbaikannya benar.

## 2. Bukti masalah

| Bukti                                                                                                                                                            | Sumber                                                                 | Level |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----- |
| Untuk bug `dev_finding`, `production`, `qa_test` tanpa Test Run, dan `user_ticket`: `POST …/retest-runs` 409, `PATCH` status 403, tidak muncul di antrean retest | Uji API di PostgreSQL sekali pakai, `main` @ `29533e66`, 2026-12-23    | E3    |
| Tiket yang dijadikan bug tidak bisa `resolved` (409), hanya bisa ditutup dengan alasan                                                                           | Uji yang sama                                                          | E3    |
| `createRetestRun` mewajibkan Test Run asal; `bug_retest_attempts.test_result_id` wajib terisi                                                                    | `apps/api/src/modules/bugs/internal/bugRetest.ts`; skema tabel         | E1    |
| Penyebab lolos "Tidak ada Test Case" pada bug di "Perbaikan production" ditolak 400: Test Case tindak lanjut harus dari Feature yang sama                        | Uji yang sama; `assertFollowUpTestCaseOnFeature` di `bugValidation.ts` | E3    |

## 3. Siapa yang terdampak

| Role      | Situasi                                                        | Seberapa sering                    | Dampak                                                     |
| --------- | -------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------- |
| QA        | Menerima temuan Developer, bug production, atau bug dari tiket | Setiap bug tanpa hasil uji         | Pekerjaan tidak bisa ditutup                               |
| PO        | Menunggu Feature yang punya bug seperti itu                    | Setiap Feature dengan bug tersebut | Sign-off dan keputusan rilis tertahan di `unverified_bugs` |
| Support   | Menunggu bug tertaut selesai                                   | Setiap tiket yang dijadikan bug    | Tiket tidak bisa ditandai selesai                          |
| Developer | Bug yang sudah diperbaiki tetap terlihat menunggu              | Sama                               | Beban kerja dan laporan tidak akurat                       |

Jumlah bug yang sudah macet di Production: `unverified`. Cara mengumpulkan: hitung bug `resolved` tanpa
`test_result_id` dengan akun Owner (baca saja).

## 4. Bila tidak dikerjakan

Satu temuan Developer yang diterima saat triase cukup untuk menghentikan rilis Feature-nya. SLA tiket
(REMAINING-WORK fase 3) juga tidak bisa menghitung "Selesai", karena definisinya adalah perbaikan
terverifikasi.

## 5. Metrik sukses

| Metrik                                                          | Baseline saat ini | Target | Cara mengukur                                             |
| --------------------------------------------------------------- | ----------------- | ------ | --------------------------------------------------------- |
| Sumber bug yang bisa sampai `verified` lewat API tanpa Test Run | 0 dari 4          | 4      | Integration test per sumber                               |
| Tiket hasil "Jadikan bug" yang bisa `resolved`                  | 0                 | Semua  | Integration test tiket → bug → verifikasi → tiket selesai |

## 6. Batasan dan di luar scope

- Bug yang berasal dari hasil uji tetap diuji ulang di Test Case asalnya.
- Unggah file bukti (backlog, keputusan Owner 2026-12-15), perubahan gate untuk beberapa QA Subtask, dan
  perhitungan SLA.

## 7. Unknown

| Pertanyaan                                 | Mengapa penting                                  | Siapa bisa menjawab |
| ------------------------------------------ | ------------------------------------------------ | ------------------- |
| Berapa bug yang sudah macet di Production? | Menentukan apakah QA perlu dibantu setelah rilis | Owner (baca saja)   |
