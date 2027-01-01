# QUICK — WORKSPACE-PERMANENT-DELETE Hapus permanen tidak lagi gagal di tengah

**Status:** Disetujui
**WRA:** 4/16 — data (penghapusan permanen, tanpa migrasi), satu modul API; contract, layar, dan izin tidak berubah
**Applicable Policy IDs:** `AUTH-007`, `DATA-003`, `DATA-004`, `TEST-001`, `SDLC-001`

## Problem

- Gejala: Hapus Permanen gagal untuk Workspace yang punya Subtask, siklus uji, tiket, Bug production di sebuah Rilis, atau Bug yang diuji ulang; lampirannya sudah dihapus sebelum kegagalan itu.
- Bukti: RFA-100. Pada tiga salinan database uji, kode di `b3791dff` gagal menghapus 876 dari 1.204 Workspace, dan pada semuanya penghapusan storage sudah dipanggil.
- Penyebab: urutan tabel ditulis tangan dan tertinggal dari skema; `parentTaskId` dikosongkan sehingga ditolak trigger; storage dibersihkan sebelum record database.

- Diperiksa juga: jalur hapus permanen lain. Test Case yang menjadi tindak lanjut Bug production, dan Requirement yang kriterianya dicakup versi Test Case, ditolak dengan galat database (500), bukan alasan. Folder Google Drive ganda hanya terhapus satu (RFA-153). Hapus lampiran satuan sudah benar.

## Perubahan

- File/path: `workspaceLifecycle.ts`, `workspaceRecords.ts` (baru), test baru, Architecture §5.
- Semua tabel ber-`workspace_id` dihapus dalam satu pernyataan, sehingga rujukan melingkar tidak menghalangi. Storage dibersihkan terakhir, sebelum commit.
- Penolakan hapus Test Case dan Requirement dijawab `409` dengan alasannya, dan layar menampilkannya. Semua folder Drive milik Workspace dihapus.
- Bukan scope: siapa yang boleh menghapus, konfirmasi nama, tata letak layar, RFA-153 bagian lain (folder ganda saat unggah dan jawaban 500 untuk berkas yang hilang).

## Acceptance Criteria → bukti

| AC                                                                                      | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                         |
| --------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| AC-1 Workspace dengan kerjaan nyata terhapus lengkap; Workspace lain dan pengguna tetap | E3                              | `workspaceDeletionCompletenessIntegration.test.ts`                           |
| AC-2 Penolakan database tidak menyentuh storage atau record                             | E3                              | test yang sama                                                               |
| AC-3 Kegagalan storage mengembalikan semua record; pengulangan berhasil                 | E3                              | test yang sama                                                               |
| AC-4 Hanya Owner, sudah diarsipkan, nama persis                                         | E3                              | `workspacePermanentDeletionApiIntegration.test.ts`                           |
| AC-5 Requirement atau Test Case yang masih dirujuk ditolak dengan alasan                | E3                              | `permanentDeletionReferencesIntegration.test.ts`, `conflictMessages.test.ts` |
| AC-6 Semua folder Google Drive milik Workspace terhapus                                 | E2                              | `googleDriveWorkspaceDeletion.test.ts` (Drive tiruan)                        |
| AC-7 Alur lewat layar, Owner dan Admin, desktop dan ponsel                              | E4 lokal                        | `workspace-permanent-delete.spec.ts`                                         |

**Test Case:** HPS-01, HPS-02, HPS-03, HPS-05, HPS-06, HPS-07

## Approval Window

- Task / baseline: WORKSPACE-PERMANENT-DELETE @ `b3791dff`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test di salinan terpisah → push → PR draf; merge menunggu Owner
- Masa berlaku dan stop condition: sampai draf diserahkan

**Disetujui:** Owner melalui chat, 2026-12-29. Mencakup push dan PR draf; merge menunggu label `owner-approved`.

## Hasil

- Test baru: pembuktian gagal pada `b3791dff` untuk AC-1, AC-2, AC-3, AC-5, dan AC-6; semuanya lulus sesudah perubahan.
- Tiga salinan database uji: 1.204 dari 1.204 Workspace terhapus, tidak ada record tersisa.
- Suite API penuh dalam empat bagian: 1.035 lulus, 1 gagal. Yang gagal `dataApiLockdownMigration.test.ts`: tabel `requirement_code_renames` sesaat tanpa RLS karena test migrasi lain. Terjadi juga pada kode `main` tanpa perubahan ini, dan lulus bila dijalankan sendiri.
- Suite web 1.216 lulus; E2E 4 lulus (desktop dan ponsel); typecheck, lint, build, docs:check, docs:completeness exit 0.
- PR: #294, Tier 2 karena mengubah Architecture; di Production sejak 2026-12-29 (`cde90827`).
- Production, 2026-12-30 lewat layar sebagai Owner: Workspace uji berisi folder, tiket, Requirement, Feature, dua Subtask, dan komentar diarsipkan lalu terhapus; Workspace lain tidak berubah. Uji ini menemukan RFA-188 ([DANGER-ZONE-EXIT](DANGER-ZONE-EXIT.md)).
- Gap: folder Google Drive berisi berkas belum dibuktikan terhapus, karena layar tidak punya unggah lampiran. Bila commit database gagal setelah storage dibersihkan, lampiran tetap hilang; ini sudah diterima ADR-008. Belum ada verifikasi independen.
