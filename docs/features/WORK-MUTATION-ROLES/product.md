# WORK-MUTATION-ROLES — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-31
**Applicable Policy IDs:** SDLC-001, AUTH-003, AUTH-009, AUTH-021, AUTH-022, FLOW-014, QA-001, TEST-001

## 1. Requirement dan AC

| Requirement                              | AC                                                                                                                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REQ-1: QA bekerja di Feature-nya         | AC-1: QA tanpa Subtask QA aktif di Feature itu ditolak `403` saat meninjau atau mengubah Subtask Developer, dan tidak ada yang berubah; QA Feature itu berhasil.            |
|                                          | AC-2: Draf Test Case dan pemetaan kriterianya hanya diubah QA Feature-nya; draf tanpa Feature hanya oleh pembuatnya.                                                        |
|                                          | AC-3: Brief Produk tidak bisa dilepas atau diberi versi lewat jalur dokumen biasa (`400`); dokumen lain hanya ditautkan atau dilepas orang yang boleh membaca Feature-nya.  |
|                                          | AC-10: Pengingat harian ke PO ditolak `403` untuk QA di luar Feature itu.                                                                                                   |
| REQ-2: Selesai lewat peninjauan          | AC-4: Subtask tidak bisa dibuat langsung ditinjau, dikembalikan, atau selesai (`400`); Planner menyetujui atau mengembalikan hanya dari status ditinjau (`409` selain itu). |
|                                          | AC-5: Pelaksana Subtask selesai atau batal tidak bisa diganti atau dikosongkan di jalur mana pun (`409`); perubahan lain tetap tersimpan.                                   |
|                                          | AC-6: Subtask QA hanya bisa diberikan ke anggota QA, termasuk oleh Owner (`400`); daftar pelaksana di layar tidak menawarkan yang lain.                                     |
| REQ-3: Kerjaan tidak tertinggal          | AC-7: Peran tidak bisa diubah selama orangnya memegang Task atau Bug yang belum selesai (`409` beserta jumlahnya), termasuk saat diundang lagi dengan peran lain.           |
|                                          | AC-8: Mengisi batas akses menampilkan jumlah kerjaan yang masih dipegang; setelah aksesnya berakhir, namanya tetap tampil dengan tanda "tidak aktif".                       |
| REQ-4: Izin membuat Task selalu berakhir | AC-9: Tanpa tanggal berarti 30 hari; tanggal lewat atau tidak sah ditolak `400`; izin lama tanpa tanggal berakhir 30 hari sejak terakhir diberikan.                         |

## 2. Peran

Lihat [authorization.md](authorization.md).

## 3. User flow

1. Tim & Akses → nama orang → pilih peran lain → bila masih memegang kerjaan, tampil "Alihkan kerjaannya
   dulu" beserta jumlahnya dan **Simpan** tidak aktif.
2. Tim & Akses → isi **Hari terakhir akses** → tampil peringatan jumlah kerjaan; tetap bisa disimpan.
3. Halaman Feature → Subtask selesai → **Assignee** terkunci dengan keterangan untuk membukanya kembali dulu.
4. Halaman Feature → Subtask QA → daftar pelaksana hanya berisi anggota QA.
5. Dokumen QA → Ringkasan Produk → tombol **Versi Baru** diganti keterangan bahwa diubah dari halaman Feature.

## 4. Wireframe

Tidak ada layar baru; hanya keterangan dan keadaan terkunci pada layar yang ada.
