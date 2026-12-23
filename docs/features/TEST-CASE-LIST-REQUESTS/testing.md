# TEST-CASE-LIST-REQUESTS — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, PERF-001, AI-010, SDLC-001

Environment: Node 24; PostgreSQL 16 sekali pakai, dibuat kosong lalu `db:migrate --env test`. E2E
memakai database terpisah yang dibuat `run.mjs`.

## 1. Matriks AC → bukti

| AC     | Bukti                                                                                                                                                                         | Level | Status |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------ |
| AC-1.1 | `qaDeskBackendB1Integration.test.ts`: draf, draf tanpa AC, aktif setelah revisi, aktif dengan draf lebih baru, dan yang dikembalikan ke draf; sama dengan endpoint per revisi | E3    | Lulus  |
| AC-1.2 | Test yang sama dengan `captureSql`: jumlah `SELECT` sama untuk 1 dan 5 Test Case                                                                                              | E3    | Lulus  |
| AC-1.3 | `QaSubtaskWorkPage.test.tsx`: 16 Test Case, satu permintaan daftar                                                                                                            | E2    | Lulus  |
| AC-2.1 | `QaSubtaskWorkPage.test.tsx`                                                                                                                                                  | E2    | Lulus  |
| AC-2.2 | Pengukuran di §2                                                                                                                                                              | E3    | Lulus  |
| AC-2.3 | `QaSubtaskWorkPage.test.tsx`; E2E `qa-test-case-sync-edit` D                                                                                                                  | E3    | Lulus  |
| AC-3.1 | `TestCaseEditPage.test.tsx`, `TestCasePages.test.tsx`                                                                                                                         | E2    | Lulus  |

## 2. Pengukuran (PERF-001)

Browser terhadap API dan PostgreSQL lokal, satu Subtask QA dengan 16 Test Case draf yang sudah punya AC.
Yang dihitung adalah permintaan ke `/v1` dari halaman itu, 2026-12-23. Spec pengukurnya sementara dan
tidak ikut di-commit.

| Langkah                                        | `main` @ `29533e66`                    | PR ini       |
| ---------------------------------------------- | -------------------------------------- | ------------ |
| Membuka halaman                                | 50                                     | 16           |
| Aktifkan pertama (status Subtask ikut berubah) | 40                                     | 5            |
| Setiap Aktifkan berikutnya                     | 39                                     | 4            |
| Membuka halaman lalu mengaktifkan 15 draf      | 636 (dihitung dari tiga baris di atas) | 77 (terukur) |

Batas Production: 100 permintaan per 5 menit per alamat IP.

## 3. Outcome pemeriksaan

| Perintah                                        | Hasil                            |
| ----------------------------------------------- | -------------------------------- |
| `npm --prefix packages/contracts run test`      | 146 lulus, 0 gagal               |
| `npm --prefix apps/api run test:integration`    | 1.018 lulus, 0 gagal, 0 dilewati |
| `npm --prefix apps/web run test`                | 1.209 lulus (202 file), 0 gagal  |
| E2E `qa-test-case-sync-edit` dan `qa-page-work` | 20/20 lulus (desktop + ponsel)   |
| `npm run validate`                              | exit 0                           |

E2E penuh menunggu CI. "Coba Lagi" juga dicoba di browser pada ketiga halaman dengan jawaban 429 buatan
(desktop dan ponsel): halaman yang sama terbuka setelah tombol ditekan.

Test "asks the API first and does not activate a draft without AC" diganti: halaman tidak lagi bertanya
sebelum Aktifkan, karena AC sudah ada di daftar dan server menolak draf tanpa AC (ADR-057, diuji di
`testCaseIntakeAndEvidenceApiIntegration.test.ts`).

## 4. Quality review (AI-010)

- Reuse: "Coba Lagi" memakai pola `reload` dan `ErrorBoundaryFallback` yang sudah dipakai halaman lain.
- Duplikasi: aturan "revisi yang berlaku" ada di server untuk daftar dan di `currentTestCaseVersion` untuk halaman ubah, yang masih butuh ID revisinya. Test server memeriksa keduanya memberi AC yang sama.
- Kode usang: pemanggilan per Test Case di `QaSubtaskWorkSection` dihapus.
- Verifier independen: belum — menunggu CI dan review Owner pada PR.

## 5. Gap

- Membuka halaman masih 16 permintaan; sisanya tidak bergantung pada jumlah Test Case.
- Batas permintaan tetap per IP, jadi beberapa orang di jaringan yang sama masih berbagi kuota.
