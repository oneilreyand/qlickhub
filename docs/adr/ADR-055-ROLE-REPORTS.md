# ADR-055 — Role reports: whose turn it is, and punctuality that does not blame the one who waits

- **Status:** Accepted — Owner melalui chat 2026-12-22 ("bisa kita update laporan saya per role ubah uinya sesuai dengan gambar uinya"), setelah rencana dan gambar per peran; SSoT: `FLOW-013`
- **Date:** 2026-12-22
- **Decision owner:** Owner; K1–K9 di [solution.md](../features/ROLE-REPORTS/solution.md)
- **Feature:** [ROLE-REPORTS](../features/ROLE-REPORTS/README.md); mengubah sebagian [ADR-044](ADR-044-WORK-CALENDAR-EFFORT-AND-CAPACITY.md) (kategori ketepatan Laporan Saya)

## Context

Laporan Saya menampilkan isi yang sama untuk semua peran dan menilai setiap kerjaan dari tanggal selesai.
Akibatnya Developer yang sudah mengirim ke QA tetap Telat selama QA belum selesai, dan QA Telat walau
belum ada yang bisa diuji. PO hanya melihat Feature yang ia laporkan sendiri.

## Decision

1. **Developer dinilai dari kirim terakhir ke QA**, yaitu perpindahan terakhir ke `in_review` di riwayat
   task. Dikembalikan lalu dikirim lagi berarti kirim yang terakhir yang dihitung. Tanpa catatan kirim,
   dinilai dari tanggal selesai dengan alasan yang terlihat; histori tidak direka (`DATA-005`).
2. **Kategori ketujuh, "Menunggu orang lain"**: Subtask Developer yang sedang direview, dan Subtask QA yang
   seharusnya telat atau berisiko tetapi Subtask Developernya belum semua dikirim dan tidak punya hambatan
   terbuka. Hambatan tetap terlihat sebagai telat atau berisiko.
3. **QA yang selesai lewat tenggat karena Developer terlambat tetap "Selesai telat"**, dengan alasannya.
4. **Feature juga berisiko** bila ada Subtask yang telat, terhambat, atau belum dimulai menjelang tenggat,
   atau ada bug critical/high terbuka. Feature yang telat tetap telat.
5. **Lingkup Planner** adalah semua Feature di Workspace tempat ia Owner/Admin/PO, bukan hanya yang ia
   laporkan. Wadah "Perbaikan production" tidak ikut.
6. **Satu bagian per jenis kerjaan** (Developer, QA, Feature). Setiap kerjaan terbuka ada di tepat satu
   daftar: giliran orang itu, atau menunggu orang lain. Keputusan Planner diambil dari antrean Tugas Saya.
7. **Pertanyaan yang belum dijawab** adalah giliran orang yang disebut (menyebut satu Planner berarti
   giliran semua Planner); tanpa sebutan, pelaksana task; bila
   penanya sendiri pelaksananya atau task belum punya pelaksana, para Planner.
8. **Penahan sign-off** di laporan QA mengikuti gate penyelesaian QA dan tidak pernah memutuskan apa pun.
9. Tidak ada skor, peringkat, atau perbandingan antar orang.
10. **Menu Laporan Saya untuk Owner/Admin** hanya tampil bila mereka ikut mengerjakan: punya Subtask yang belum
    selesai, atau menjadi PO, Developer, atau QA di Workspace aktif lain. Pantauan tim ada di Leader Hub.
    Visibilitas menu bukan izin (`AUTH-001`); halamannya tetap bisa dibuka.

## Alternatives and consequences

Menilai Developer dari kirim pertama ditolak karena pengiriman yang dikembalikan akan terlihat tepat waktu.
Menghapus Telat dari QA sepenuhnya ditolak karena penundaan QA sendiri tidak akan terlihat. Halaman terpisah
per peran ditolak karena aturan akan terduplikasi. Konsekuensi: angka Telat di Laporan Saya turun untuk
kerjaan yang sudah dikirim, sehingga berbeda dengan Leader Hub sampai P2b menerapkan aturan yang sama; CSV
bertambah kolom "Dikirim ke QA"; tidak ada migrasi.
