# QUICK — TEST-CASE-DRAFT-AC QA bisa melengkapi draf Test Case yang belum punya AC

**Status:** Selesai
**WRA:** 3/16 — satu lapisan web, dua halaman dan satu formulir (2), E2E dan unit test (1); API, kontrak, data, migrasi, dan otorisasi tidak berubah (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: halaman ubah mengunci pilihan AC, tetapi menyimpan mewajibkan minimal satu AC. Draf tanpa AC tidak bisa disimpan sama sekali.
- Kena: 16 draf REQ-042, REQ-043, REQ-044 di Production yang dipindahkan migrasi 112 (SINGLE-TEST-CASE-SOURCE; migrasi tidak mengisi AC), dan Test Case hasil impor spreadsheet (`testCaseImportService` tidak mengisi AC).
- Gejala lain: tombol "Aktifkan" tetap bisa ditekan tanpa AC. Setelah aktif, AC tidak bisa dipetakan lagi (API hanya menerima revisi draf), dan gate rilis gagal dengan `acceptance_criteria_uncovered`.
- Gejala lain: deskripsi Test Case, tempat Given/When/Then hasil pindahan disimpan, tidak tampil di halaman web mana pun.
- Bukti: 16 draf terlihat tanpa AC di Subtask QA `abfc2a63` Production, 2026-12-23 17:18 WIB (akun Owner, hanya baca); uji lokal @ `50b7eb1c`: AC terkunci, tidak tersimpan, pesan "Pilih minimal satu AC yang diuji."

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/myTasks/TestCaseEditor.tsx` — AC bisa dipilih selama draf, hanya dari requirement Test Case itu; catatan (deskripsi) tampil dan bisa diubah bila ada; Test Case aktif tanpa AC tetap bisa disimpan;
  - `apps/web/src/pages/TestCaseEditPage.tsx` — simpan AC ke revisi draf sebelum definisi; AC yang dikecualikan tetap dibawa;
  - `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`, `apps/web/src/pages/QaSubtaskWorkSection.tsx` — "Aktifkan" terkunci selama belum ada AC, dengan keterangan; dicek lagi ke API saat ditekan;
  - `apps/web/src/lib/utils/currentTestCaseVersion.ts` (baru), `apps/web/src/lib/utils/testCaseDefinitionDiff.ts`;
  - test dan E2E di bagian bukti; kartu ini.
- Bukan scope: API dan aturan aktivasi di server (tool MCP `update_test_case` masih bisa mengaktifkan tanpa AC), kolom AC di impor spreadsheet, dan memilih AC untuk Test Case yang sudah aktif.

Policy: `QA-001`, `UI-001`, `UI-003`, `TEST-001`, `SDLC-002`.

## Acceptance Criteria → bukti

| AC                                                                                                            | Bukti (E-level) | Perintah / observasi                                                                 |
| ------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------ |
| AC-1: QA memilih AC pada draf tanpa AC, menyimpan, lalu mengaktifkan; revisi aktif membawa AC dan definisinya | E3              | E2E `qa-test-case-sync-edit` D (desktop + ponsel)                                    |
| AC-2: "Aktifkan" terkunci selama draf belum punya AC, dan keterangannya menyebut langkah berikutnya           | E3              | E2E D; `QaSubtaskWorkView.test.tsx`; `QaSubtaskWorkPage.test.tsx` (AC belum termuat) |
| AC-3: catatan Test Case tampil di halaman ubah dan bisa diubah                                                | E3              | E2E D; `TestCaseEditor.test.tsx`; `testCaseDefinitionDiff.test.ts`                   |
| AC-4: AC Test Case aktif tetap terkunci, dan perubahan lain tetap bisa disimpan                               | E3              | E2E B; `TestCaseEditPage.test.tsx`                                                   |

## Approval Window

- Task / baseline: TEST-CASE-DRAFT-AC @ `50b7eb1c`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1); tanpa merge dan tanpa auto-merge oleh agent
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-23 17:26 WIB — "ok jalankan" atas usulan PR Test Case, PR Login, dan PR Laporan tim.

## Hasil

- `npm --prefix apps/web run test` — 1.193 lulus (202 file), 0 gagal.
- E2E `qa-test-case-sync-edit` dan `qa-page-work` di PostgreSQL 16 sekali pakai — 20/20 lulus (desktop + ponsel). Tampilan daftar dan halaman ubah dilihat di 1280 px dan 390 px, tema gelap.
- `npm run validate` — exit 0.
- Kontrol negatif: tanpa pemeriksaan ke API, uji "does not activate a draft without AC" gagal. Di `main`, draf tanpa AC tidak tersimpan.
- PR dan tier: Tier 1.
- Gap: E2E penuh dijalankan CI. Belum diuji dengan akun QA di Production.
