# QUICK — QA-TEST-CASE-EDIT-SYNC Ubah Test Case dari web, daftar dan gate halaman kerja QA tetap sinkron

**Status:** Selesai
**WRA:** 4/16 — satu halaman web baru + rute (1), perbaikan klien API (1), dua perbaikan kecil halaman QA (1), E2E dan unit test (1); tanpa API, kontrak, data, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

Temuan yang dicatat dari E4 Production 2026-12-16. Laporan sumber belum ditemukan di repositori.

1. QA-DESK-SIMPLIFY REQ-5 ("QA dapat … mengedit test case") tidak punya jalur di web: halaman kerja
   QA dan halaman run tanpa aksi ubah; `updateTestCase` di web hanya dipakai untuk aktivasi. API
   `PATCH /test-cases/:id` sudah mendukung edit di tempat (0 run) dan revisi baru (sudah dijalankan).
2. Setelah menghapus Test Case, daftar berkurang tetapi panel syarat (gate) dan ringkasan alur QA
   tetap lama sampai halaman dimuat ulang. Bukti lokal: spec E2E A gagal di
   `0/1 Requirement tertaut telah dicakup` sebelum perbaikan. Penyebab: `confirmDelete` hanya
   menyaring state lokal tanpa menaikkan `reloadKey` yang dipakai `ReleaseAssurancePanel`.
3. Form "Lapor sebagai bug" menampilkan Developer penerima sebagai "Developer". Penyebab:
   `TestCaseRunPage` tidak memuat daftar anggota (berbeda dari `SubtaskWorkPage`/`BugWorkPage`),
   sehingga nama jatuh ke fallback saat halaman run dibuka langsung.
4. Ditemukan saat menulis edit: `listTestCaseVersionAcceptanceCriteria` dan
   `replaceTestCaseVersionAcceptanceCriteria` di web membaca `mappings` dari akar respons, padahal API
   membungkusnya sebagai `{ acceptanceCriterionMappings }`. Akibatnya kode AC di daftar Test Case
   halaman kerja QA (mis. "TC-01 · AC-1") selalu kosong — terlihat juga di Production.

Catatan: gejala "daftar kosong setelah tambah Test Case" dari laporan E4 tidak terulang di lokal
(spec A lulus di bagian itu sebelum perbaikan); assertion-nya dipertahankan sebagai penjaga regresi,
tanpa perubahan kode untuk gejala itu.

## Perubahan

- File/path:
  - `apps/web/src/pages/TestCaseEditPage.tsx` (baru), rute `/tests/cases/:testCaseId/edit` di
    `apps/web/src/app/App.tsx`, `getTestCaseEditPath` di `apps/web/src/lib/utils/taskRoutes.ts`;
  - `apps/web/src/lib/utils/testCaseDefinitionDiff.ts` (baru) — hanya field yang berubah dikirim,
    jadi simpan tanpa perubahan tidak membuat revisi;
  - `apps/web/src/components/ui/organisms/myTasks/TestCaseEditor.tsx` — mode `edit`: nilai awal,
    AC terkunci (pemetaan AC hanya untuk revisi draf), peringatan revisi baru bila sudah dijalankan;
  - `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx` dan
    `apps/web/src/pages/QaSubtaskWorkSection.tsx` — aksi "Ubah" untuk QA yang ditugaskan; muat ulang
    setelah hapus;
  - `apps/web/src/pages/TestCaseRunPage.tsx` — `fetchMembers` saat dibuka;
  - `apps/web/src/lib/api/testManagementService.ts` — buka pembungkus `acceptanceCriterionMappings`;
  - test: `apps/web/e2e/specs/qa-test-case-sync-edit.spec.ts` (baru),
    `apps/web/src/lib/utils/__tests__/testCaseDefinitionDiff.test.ts` (baru),
    `apps/web/src/pages/__tests__/QaSubtaskWorkPage.test.tsx`.
- Bukan scope: API, kontrak, aturan otorisasi (backend tetap menegakkan `AUTH-001`/QA scope),
  pengubahan AC pada Test Case aktif, gejala "daftar kosong setelah tambah" yang tidak terulang.

Policy: `QA-001`, `UI-001`, `UI-003`, `TEST-001`, `SDLC-002`.

## Acceptance Criteria → bukti

| AC                                                                                                                                             | Bukti (E-level) | Perintah / observasi                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------ |
| AC-1: QA yang ditugaskan membuka "Ubah" dari halaman kerja QA, mengubah judul, dan perubahan tampil di daftar; AC tampil terpilih dan terkunci | E3              | E2E B (desktop + mobile)                                           |
| AC-2: setelah hapus Test Case, gate memperbarui cakupan tanpa muat ulang                                                                       | E3              | E2E A; unit `deletes an unexecuted Test Case` memeriksa muat ulang |
| AC-3: halaman run yang dibuka langsung menampilkan nama Developer penerima bug                                                                 | E3              | E2E C                                                              |
| AC-4: daftar Test Case menampilkan kode AC yang dipetakan                                                                                      | E3              | E2E B (`· AC-1`)                                                   |
| AC-5: simpan tanpa perubahan tidak mengirim `PATCH`                                                                                            | E2              | unit `testCaseDefinitionDiff`                                      |
| AC-6: viewer bukan QA yang ditugaskan tidak melihat "Ubah"                                                                                     | E2              | unit `is read-only for a non-assigned viewer`                      |

## Approval Window

- Task / baseline: QA-DESK-SIMPLIFY (REQ-5) dan temuan E4 2026-12-16 @ `main` `23529e38`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: reproduksi E2E → perbaikan → test → commit → push branch → PR Tier 1; tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau aturan otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-16 22:00 WIB — "Ok jalankan semua" atas saran: buat UI edit Test Case (bukan mengubah AC), perbaiki daftar/gate yang tidak sinkron dan nama penerima bug, dalam satu PR yang menunggu merge Owner.

## Hasil

- Sebelum (perubahan web dikembalikan sementara, PostgreSQL 16 lokal):
  - E2E A gagal di `0/1 Requirement tertaut telah dicakup` (gate basi setelah hapus);
  - E2E B gagal di `· AC-1` dengan klien lama (`listTestCaseVersionAcceptanceCriteria`);
  - E2E C gagal: opsi Developer penerima tanpa nama Developer.
- Sesudah: `npm --prefix apps/web run test:e2e -- qa-test-case-sync-edit` — 6/6 lulus (desktop + mobile).
- Unit: vitest web penuh, `tsc --noEmit`, `eslint` tanpa peringatan baru pada file yang diubah.
- PR dan tier: Tier 1.
- Suite E2E penuh dengan perubahan ini (PostgreSQL 16 lokal): 115 lulus, 0 gagal, 1 skip (`e2e-sdlc-flow` mobile, disengaja) dari 116.
- Gap: Tidak ada.
- Lanjutan 2026-12-23: pilihan AC di mode ubah sekarang terbuka selama Test Case masih draf, lihat
  [TEST-CASE-DRAFT-AC](TEST-CASE-DRAFT-AC.md). Untuk Test Case aktif tetap terkunci.
