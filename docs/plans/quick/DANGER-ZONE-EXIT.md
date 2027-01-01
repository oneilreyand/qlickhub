# QUICK — DANGER-ZONE-EXIT Layar meninggalkan Zona Bahaya setelah Hapus Permanen

**Status:** Disetujui
**WRA:** 1/16 — satu halaman web; API, contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `AUTH-007`, `UI-001`, `TEST-001`, `SDLC-001`

## Problem

- Gejala: setelah Hapus Permanen berhasil, Owner tetap di tab Zona Bahaya, tetapi Workspace aktif sudah berganti ke Workspace berikutnya. Tombol "Arsipkan Workspace" milik Workspace itu langsung tampil.
- Bukti: RFA-188, terlihat di Production pada 2026-12-30.
- Penyebab: `WorkspaceSettingsPage` hanya menutup jendela konfirmasi; `tab=bahaya` tetap ada di alamat.

## Perubahan

- File/path: `WorkspaceSettingsPage.tsx` dan test-nya, `workspace-permanent-delete.spec.ts`.
- Setelah penghapusan berhasil, Owner pindah ke Task Hub (`/work?tab=tasks`). Alamat Zona Bahaya diganti, jadi tombol Kembali tidak membukanya lagi. Bila tidak ada Workspace tersisa, halaman itu sudah menampilkan pembuatan Workspace pertama.
- Penghapusan yang gagal tetap di Zona Bahaya Workspace yang sama.
- Bukan scope: siapa yang boleh menghapus, konfirmasi nama, isi penghapusan, dan berganti Workspace dari menu samping saat Zona Bahaya terbuka.

## Acceptance Criteria → bukti

| AC                                                                                | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                   |
| --------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| AC-1 Berhasil: pindah ke Task Hub, tanpa tombol arsip Workspace berikutnya        | E2, E4 lokal                    | `WorkspaceSettingsPage.test.tsx`, `workspace-permanent-delete.spec.ts` |
| AC-2 Gagal: tetap di Zona Bahaya Workspace yang sama dan jendelanya tetap terbuka | E2                              | `WorkspaceSettingsPage.test.tsx`                                       |
| AC-3 Tombol Kembali tidak membuka Zona Bahaya lagi                                | E4 lokal                        | `workspace-permanent-delete.spec.ts`                                   |

**Test Case:** HPS-04

## Approval Window

- Task / baseline: DANGER-ZONE-EXIT @ `cde90827`
- Path yang diizinkan: daftar di atas, `TODO.md`, dan status Quick Card WORKSPACE-PERMANENT-DELETE
- Urutan aksi: edit → test di salinan terpisah; push → PR draf; merge menunggu Owner
- Masa berlaku dan stop condition: sampai draf diserahkan

**Disetujui:** Owner melalui chat, 2026-12-30. Mencakup push dan PR draf; merge menunggu Owner.

## Hasil

- Gagal di `cde90827`, lulus sesudah perubahan: test komponen AC-1, dan E2E AC-1 di desktop dan ponsel. Test AC-2 menjaga perilaku yang sudah benar dan lulus di keduanya. AC-3 hanya dijalankan pada kode baru, karena di kode lama test berhenti di AC-1.
- E2E `workspace-permanent-delete.spec.ts` 4 lulus (desktop dan ponsel). Pemeriksaan nama Workspace yang tersisa kini di halaman Pengaturan, karena Owner tidak lagi berada di sana setelah menghapus.
- Suite web 1.218 lulus; `npm run validate` dan build web exit 0. Suite API tidak dijalankan karena API tidak berubah.
- PR: #296 (draf), Tier 1.
- Gap: belum diuji di Production dan belum ada verifikasi independen.
