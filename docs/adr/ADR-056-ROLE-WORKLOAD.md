# ADR-056 — Role workload: what is still left, against the capacity still left

- **Status:** Accepted — Owner melalui chat 2026-12-22 ("ok buatkan plannya", lalu "ok setuju" untuk W1–W7); SSoT: `FLOW-011`, `FLOW-013`
- **Date:** 2026-12-22
- **Decision owner:** Owner; W1–W7 di [solution.md](../features/ROLE-WORKLOAD/solution.md)
- **Feature:** [ROLE-WORKLOAD](../features/ROLE-WORKLOAD/README.md); mengganti butir 4 [ADR-044](ADR-044-WORK-CALENDAR-EFFORT-AND-CAPACITY.md) (beban harian). Butir lain ADR-044 tetap berlaku

## Context

Beban dihitung dari semua Subtask yang dijadwalkan pada suatu hari, apa pun statusnya. Akibatnya Subtask yang
telat dari minggu lalu bernilai 0%, kerjaan yang sudah selesai atau sudah dikirim ke QA tetap dihitung, hari
libur tidak mengurangi kapasitas padahal cuti mengurangi, dan Subtask yang jadwalnya hanya jatuh di hari libur
hilang tanpa keterangan. Satu rumus itu juga dipakai untuk semua peran, sehingga review, retest, dan perbaikan
bug tidak terlihat.

## Decision

1. **Mulai hari ini, beban = poin yang belum selesai ÷ kapasitas yang tersisa.** Kapasitas minggu berjalan
   dihitung dari hari ini sampai akhir minggu. Hari libur (di semua Workspace orang itu) dan hari cuti
   sama-sama mengurangi kapasitas, dan hari yang libur sekaligus cuti dikurangi sekali.
2. **Poin per Subtask:**
   - selesai, dibatalkan, atau sedang direview: tidak dihitung;
   - belum dimulai: poin penuh, dibagi rata dari hari ini (atau tanggal mulai) sampai tenggat;
   - sedang dikerjakan: bagian hari yang tersisa menurut jadwalnya, karena kemajuan tidak dicatat;
   - lewat tenggat: poin penuh, dibagi rata ke sisa hari kerja minggu ini;
   - tidak ada hari kerja tersisa di jadwalnya: poin penuh di hari kerja terakhir sebelum tenggat, atau hari
     kerja berikutnya bila hari itu sudah lewat;
   - Subtask QA yang Subtask Developernya belum semua dikirim ([ADR-041](ADR-041-QA-READINESS-PER-REQUIREMENT-AND-SERVER-SIDE-QA-FLOW.md)): tidak dihitung minggu
     ini dan disebut jumlahnya; bagian jadwal mulai minggu depan tetap dihitung sebagai rencana.
3. **Kerjaan yang belum selesai tidak pernah hilang diam-diam.** Yang tidak masuk persen (tanpa effort, menunggu
   Developer) disebut jumlahnya di layar yang sama.
4. **Hari sebelum hari ini menampilkan rencana**, karena sisa kerjaan di masa lalu tidak tercatat dan tidak
   direka (`DATA-005`).
5. **"Minggu ini" adalah minggu yang memuat hari kerja berikutnya.** Pada akhir pekan atau hari libur penutup
   minggu, tidak ada kapasitas yang tersisa untuk dibagi, jadi yang ditampilkan adalah minggu kerja berikutnya.
6. **Persen hanya untuk Developer dan QA, antrean untuk semua peran, dan keduanya tidak dijumlahkan.** Batas
   aman 80% untuk Developer dan 60% untuk QA; sisanya ruang untuk perbaikan, review, dan retest. Antrean PO
   dihitung per Workspace karena keputusannya dimiliki bersama. Label Aman, Penuh, atau Perlu dibantu selalu
   disertai alasan. Dibangun di P2 dan P3.
7. **Bug tidak menaikkan persen.** Kualitas tetap dinilai per tim dan per Feature; siapa penyebab bug tidak
   dicatat dan tidak direka.
8. Tidak ada skor, peringkat, atau perbandingan antar orang. Semua angka bersifat saran (ADR-024).

Subtask yang dikembalikan QA tetap dihitung seperti kerjaan yang sedang berjalan sampai P2 menampilkannya di
"Perbaikan", supaya tidak ada kerjaan yang hilang dari layar di antara dua rilis.

**P2 (2026-12-23) memenuhi butir 6 untuk Developer dan QA:** Subtask yang dikembalikan QA pindah ke "Perbaikan" dan
keluar dari persen. "Perlu dibantu" berarti beban di atas 100%, atau ada yang menunggu lebih dari 2 hari kerja: bug
Critical atau Major, Subtask yang dikembalikan, review, atau retest. PO, Owner, dan Admin yang memegang Subtask
sendiri diukur seperti Developer dalam kelompok terpisah. Orang yang cuti di semua sisa hari kerjanya diberi label
Cuti, bukan Aman, karena ia tidak punya ruang.

## Alternatives and consequences

Membagi sisa poin dengan kapasitas seminggu penuh ditolak karena semua orang akan terlihat longgar setiap Jumat.
Mengira-ngira kemajuan Subtask yang telat ditolak karena datanya tidak ada. Memberi poin pada bug atau review
ditolak karena nilainya akan direka dan memberi kesan bahwa bug adalah prestasi. Konsekuensi: angka Beban kerja,
Ikhtisar, Laporan tim, Laporan Saya, dan alasan "melebihi kapasitas" pada kesehatan Feature berubah bersamaan;
Subtask lama yang tidak pernah ditutup menaikkan beban pelaksananya sampai dirapikan; tidak ada migrasi.
