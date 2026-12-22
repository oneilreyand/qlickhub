# ROLE-REPORTS — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh PO/Owner
**Disetujui:** Owner melalui chat, 2026-12-22, setelah membaca hasil audit laporan per peran
**Applicable Policy IDs:** SDLC-001, FLOW-013

## 1. Masalah

Laporan Saya menampilkan hal yang sama untuk semua peran, sehingga tidak ada yang mendapat jawaban yang ia
butuhkan. Beberapa angkanya juga salah alamat: Developer yang sudah mengirim ke QA tetap dihitung telat
selama QA belum selesai mereview.

## 2. Bukti masalah

| Bukti                                                                                            | Sumber                                                         | Level |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ----- |
| Subtask `in_review` lewat tenggat berstatus Telat walau dikirim sebelum tenggat                  | `workReportRules.ts` pada `471b4285`; akun Developer lewat MCP | E1/E4 |
| Subtask selesai dinilai dari tanggal disetujui QA, bukan tanggal kirim                           | `workReport.ts` pada `471b4285`                                | E1    |
| QA dihitung telat walau Subtask Developer yang harus ia uji belum dikirim                        | `workReportRules.ts` pada `471b4285`                           | E1    |
| PO hanya melihat Feature yang ia laporkan sendiri, tanpa progres, keputusan, atau pertanyaan tim | `workReport.ts` pada `471b4285`                                | E1    |
| Laporan hanya menghitung; tidak ada langkah berikutnya atau siapa yang ditunggu                  | Halaman `/my-report`                                           | E1    |

## 3. Siapa yang terdampak

| Role          | Situasi                                     | Seberapa sering | Dampak                                       |
| ------------- | ------------------------------------------- | --------------- | -------------------------------------------- |
| Developer     | Kerjaan sudah dikirim, masih tertulis Telat | Setiap review   | Angka tidak dipercaya                        |
| QA            | Tidak tahu Feature mana yang siap diuji     | Setiap hari     | Buka Feature satu per satu                   |
| PO            | Tidak melihat keputusan yang menunggu       | Setiap hari     | Rilis dan jawaban tertunda                   |
| Owner / Admin | Laporan Saya bercampur dengan pantauan tim  | Mingguan        | Bingung memilih Laporan Saya atau Leader Hub |

## 4. Bila tidak dikerjakan

Angka telat terus menunjuk orang yang salah, dan laporan tidak dipakai untuk menentukan langkah.

## 5. Metrik sukses

| Metrik                                                          | Baseline saat ini | Target | Cara mengukur           |
| --------------------------------------------------------------- | ----------------- | ------ | ----------------------- |
| Subtask yang dikirim sebelum tenggat tetapi tertulis Telat      | Ada               | 0      | Integration test AC-1.1 |
| Entri terbuka yang muncul di dua daftar sekaligus               | Tidak berlaku     | 0      | Integration test AC-2.2 |
| Penahan sign-off di laporan berbeda dengan gate penyelesaian QA | Tidak berlaku     | 0      | Integration test AC-3.3 |

## 6. Batasan dan di luar scope

- Tidak ada skor, peringkat, atau perbandingan antar orang.
- Laporan Support menunggu angka SLA (BUG-INTAKE-SLA).
- Tidak mengubah status task, gate QA, atau gate rilis.

## 7. Unknown

| Pertanyaan                                             | Mengapa penting                                 | Siapa bisa menjawab |
| ------------------------------------------------------ | ----------------------------------------------- | ------------------- |
| Apakah daftar terasa tepat bagi QA dan PO sehari-hari? | Bukti sejauh ini dari data uji, bukan pemakaian | QA dan PO saat UAT  |
