# SESSION-CHECK-RESILIENCE — Authorization

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-005

Aturan siapa yang boleh mengakses tidak berubah. Sesi yang tidak bisa diperiksa tetap ditolak: API
menjawab 500 sebelum menjalankan route, dan web tidak menampilkan isi halaman.

Perpanjangan cookie hanya terjadi setelah sesi lolos pemeriksaan yang sama. Sesi yang dicabut tidak
bisa diperpanjang.
