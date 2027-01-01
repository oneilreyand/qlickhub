# Test Case

**Status:** Navigation index
**Policy:** `TEST-002`, [ADR-064](../adr/ADR-064-TEST-CASE-WITH-EVERY-CHANGE.md)

Daftar Test Case aplikasi QlickHub. Setiap perubahan aplikasi wajib menambah, mengubah, atau menunjuk Test
Case di sini, supaya tidak ada perbaikan yang lupa diuji lagi pada rilis berikutnya.

| Kelompok                   | Isi                                                                             | Berkas                                                  |
| -------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `AKS`, `KRJ`, `TCD`, `HPS` | Siapa boleh membaca dan mengubah, peran anggota, draf Test Case, hapus permanen | [Akses, peran, dan hapus permanen](ACCESS-AND-ROLES.md) |

## Manual atau otomatis

- **Manual:** dijalankan QA lewat layar.
- **Otomatis:** memeriksa aturan di server yang tidak bisa dicoba dari layar mana pun. CI menjalankannya di setiap PR;
  QA tidak perlu mengerjakannya dengan Postman. Saat mencatat hasil rilis, lampirkan tautan CI sebagai bukti.

## Menambah Test Case

1. Tambahkan bagian `### <ID> — <judul>` di berkas kelompoknya dengan isian yang sama seperti contoh yang ada.
   ID tidak dipakai ulang, juga setelah Test Case dihapus.
2. Bila **Dijalankan** berisi Otomatis, sebut berkas dan nama tesnya. Pemeriksaan gagal bila tesnya hilang atau
   berganti nama.
3. Tulis ID-nya pada baris `**Test Case:**` di Quick Card atau `testing.md` Feature. Bila memang tidak ada
   perilaku yang berubah, tulis `Tidak perlu — ` diikuti alasannya.
4. Jalankan `npm run tc:check`.

## Mengimpor ke QlickHub

`npm run tc:export -- test-cases.csv` membuat berkas CSV sesuai template impor. Wizard impor hanya ada di halaman
Subtask QA, dan hanya menerima Requirement yang ditautkan ke Feature itu. Berkas yang sama diimpor dari Subtask QA
setiap Feature terkait; baris milik Feature lain ditandai dan dilewati. Semua masuk sebagai draf, lalu QA memilih
Acceptance Criteria sebelum mengaktifkan. Impor mengubah Subtask QA yang belum dimulai menjadi sedang dikerjakan.

Katalog ini sumbernya. Ubah di sini dulu, lalu impor lagi.
