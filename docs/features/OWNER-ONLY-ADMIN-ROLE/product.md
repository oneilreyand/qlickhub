# OWNER-ONLY-ADMIN-ROLE — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-15 ("ok jalankan dengan rekomendasimu", D1 = b) dan 2026-12-16 (jawaban: memberi dan menghapus Admin juga khusus Owner)
**Applicable Policy IDs:** SDLC-001, AUTH-018, TEST-001

## 1. Requirement dan AC

| Requirement                                            | AC                                                                                                                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REQ-1: Hanya Owner yang mengubah peran seorang Admin.  | AC-1.1: Admin yang mengubah peran Admin lain mendapat `403` "Hanya Owner Workspace yang bisa mengubah peran Admin."; peran tidak berubah. Owner berhasil.       |
| REQ-2: Hanya Owner yang memberi peran Admin.           | AC-2.1: Admin yang mengubah peran anggota menjadi Admin atau mengundang dengan peran Admin mendapat `403`; tidak ada user/keanggotaan tercipta. Owner berhasil. |
|                                                        | AC-2.2: Pratinjau impor CSV menandai baris Admin "Hanya Owner Workspace yang bisa memberi peran Admin." bagi Admin; commit tidak membuat baris itu.             |
| REQ-3: Hanya Owner yang menghapus Admin.               | AC-3.1: Admin yang menghapus Admin lain mendapat `403` (aturan lama, kini tercatat di AUTH-018).                                                                |
| REQ-4: UI tidak menawarkan aksi yang akan ditolak.     | AC-4.1: Bagi aktor yang hanya Admin, opsi peran Admin tidak tampil di Ubah akses dan Undang anggota; Admin tampil baca saja dengan penjelasan.                  |
| REQ-5: Perubahan peran lain oleh Admin tetap berjalan. | AC-5.1: Admin tetap bisa mengubah QA menjadi PO dan mengundang QA.                                                                                              |

## 2. Peran

Owner: mengelola Admin. Admin: mengelola PO, Developer, QA, Support. Peran lain tidak terlibat.

## 3. User flow

1. Admin membuka Anggota & Akses → sel Admin lain → dialog menampilkan "Hanya Owner yang bisa mengubah
   Admin", pilihan peran terkunci, tombol Keluarkan tidak ada.
2. Admin membuka sel anggota non-Admin → pilihan peran tanpa Admin.
3. Admin membuka Undang anggota → Workspace yang bukan miliknya tidak menawarkan Admin; template berisi
   Admin di Workspace itu dilewati (terhitung di "dilewati").
4. Owner melihat semua opsi seperti sebelumnya.

## 4. Wireframe

Tidak ada layar baru; satu `Alert` info di dialog Ubah akses dan opsi peran yang disaring.
