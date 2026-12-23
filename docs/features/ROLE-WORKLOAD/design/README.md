# ROLE-WORKLOAD — Design Exports

**Status:** Gambar P2 disetujui Owner melalui chat, 2026-12-23
**Policy:** `DOC-007` ([ADR-037](../../../adr/ADR-037-DESIGN-ASSET-WORKFLOW.md))
**Sumber kerja:** canvas Design "Laporan per peran" (privat, bukan acuan resmi):
https://claude.ai/artifact/VJmr84Vwx9Xp8Q4HRvN1ZP
**Sumber di repo:** [`source/`](source/BebanKerja.dc.html) — artboard `.dc.html`

Semua nama, angka, dan tanggal di gambar adalah contoh.

| File                                               | Artboard                | Desktop 1280 | HP 390 |
| -------------------------------------------------- | ----------------------- | ------------ | ------ |
| `02-beban-kerja.webp`, `02-beban-kerja-phone.webp` | `BebanKerja`, `BebanHp` | Ada          | Ada    |
| `02-ikhtisar.webp`                                 | `LeaderIkhtisar`        | Ada          | —      |

"Menunggu keputusan PO" dan "Perlu tindakanmu" di gambar dibangun di P3. Gambar Detail per orang diekspor saat P2b
dimulai. Varian Dark tidak digambar; pemetaannya mengikuti ADR-034.

## Beda antara gambar dan aplikasi

| Di gambar                                                 | Di aplikasi                                                    | Alasan                                                                   |
| --------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Nama membuka halaman                                      | Nama membuka jendela berisi daftar kerjaannya                  | Halaman Detail per orang adalah P2b                                      |
| "Di bawah batas aman"                                     | "Dalam batas aman"                                             | Beban yang tepat di batas masih Aman                                     |
| Saringan spesialisasi dan jumlah minggu di kepala halaman | Di dalam tab                                                   | Hanya berlaku untuk tab ini                                              |
| Tiga label                                                | Ditambah Cuti                                                  | Orang yang cuti sepanjang sisa minggu tidak punya ruang, jadi bukan Aman |
| Dua kelompok                                              | Ditambah "PO, Owner, dan Admin yang memegang Subtask" bila ada | Kerjaan mereka tidak boleh hilang dari layar                             |
| HP menampilkan satu minggu berikutnya                     | Semua minggu yang dipilih                                      | Pilihan 4 atau 8 minggu juga ada di HP                                   |
| Tabel di semua lebar desktop                              | Kartu sampai 1279 px                                           | Sidebar memakai tempat; tabel QA punya sembilan kolom                    |
