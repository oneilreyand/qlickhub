# TASK-DESCRIPTION-LIMIT — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, AI-010, UI-003, SDLC-001

Environment: Node 24.24.0; PostgreSQL 16 sekali pakai, `qa_management_test` dibuat kosong lalu
`db:migrate --env test` dari migrasi kanonis. E2E memakai database terpisah yang dibuat `run.mjs`.

## 1. Matriks AC → bukti

| AC     | Bukti                                                                                                                                                                                   | Level  | Status |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| AC-1.1 | `taskDescriptionLimitApiIntegration.test.ts` (PATCH, GET, POST, aktivitas; tepat 20.000 karakter tiga-byte); `mcpP12TaskReadinessPostgresIntegration.test.ts`; E2E dibaca dari database | E3, E4 | Lulus  |
| AC-1.2 | `taskDescriptionLimitApiIntegration.test.ts`: 400, `field: description`, baris tidak berubah                                                                                            | E3     | Lulus  |
| AC-1.3 | `taskDescriptionLimitApiIntegration.test.ts`: QA lain 403, baris tidak berubah                                                                                                          | E3     | Lulus  |
| AC-2.1 | `Textarea`, `SubtaskDescriptionEditor`, `TaskDetailOverviewTab`, `CreateSubtaskModal` test; E2E 390, 768, 1440 px tanpa overflow                                                        | E2, E4 | Lulus  |
| AC-2.2 | `apiClient.test.ts`                                                                                                                                                                     | E2     | Lulus  |

## 2. Outcome pemeriksaan

| Perintah                                           | Exit | Hasil                                                |
| -------------------------------------------------- | ---- | ---------------------------------------------------- |
| `npm --prefix packages/contracts run test`         | 0    | 146 lulus, 0 gagal, 0 skip                           |
| `npm --prefix apps/api run test:integration`       | 0    | 946 lulus, 0 gagal, 0 skip                           |
| `npm --prefix apps/web run test`                   | 0    | 1.151 lulus (196 file), 0 gagal                      |
| `npm --prefix apps/web run build`                  | 0    | Lulus; peringatan ukuran chunk bawaan                |
| `npm run validate`                                 | 0    | Lulus; lint 0 error, 13 warning                      |
| `node apps/web/e2e/run.mjs task-description-limit` | 0    | 8 lulus (desktop + iPhone 13)                        |
| `node apps/web/e2e/run.mjs` (seluruh spec)         | 0    | 127 lulus, 1 skip disengaja (mobile `e2e-sdlc-flow`) |

Baris alasan di dekat tombol Simpan ditambahkan setelah putaran pertama; suite web, `validate`, dan E2E
penuh dijalankan ulang sesudahnya. Suite API dan kontrak tidak tersentuh oleh perubahan itu.

Percobaan awal yang gagal lalu diperbaiki pada test, bukan pada kode aplikasi: data uji AC-1.1 semula
kurang dari 5.000 karakter, dan selektor E2E Subtask mencari tombol yang tidak ada di halaman itu.

## 3. Quality review (§2A.H)

| Dimensi                     | Metode & scope                                                  | Temuan                                                                                       | Status     |
| --------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------- |
| Reuse / DRY                 | `grep` angka 5.000 di `apps/*/src` dan `packages/contracts/src` | Batas deskripsi task kini satu konstanta; penghitung satu atom untuk dua jenis editor        | resolved   |
| Duplikasi / tumpang tindih  | Diff dan `lib/api`                                              | `lengthLimitMessages.ts` terpisah dari `conflictMessages.ts` karena menangani 400, bukan 409 | none found |
| Kode usang / tidak terpakai | `grep` pemakai prop dan ekspor baru                             | Semua dipakai; tidak ada kode lama yang ditinggalkan                                         | none found |
| Boundary & best practice    | Kontrak, policy, body limit `app.ts`                            | Validasi tetap di backend; tidak ada perubahan otorisasi                                     | none found |
| Bukti regresi               | Suite API, web, kontrak                                         | Ukuran respons daftar task dengan banyak deskripsi panjang belum diukur                      | follow-up  |

## 4. Gap

- Mermaid dimuat dari CDN yang tidak terjangkau di environment uji, jadi tampilan diagram panjang di
  aplikasi belum diperiksa di browser; masuk smoke Production di [release.md](release.md).
- Verifier independen: belum — menunggu CI dan review Owner pada PR.
