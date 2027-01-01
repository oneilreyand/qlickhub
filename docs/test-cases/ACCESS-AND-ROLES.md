# Test Case: Akses, peran, dan hapus permanen

**Status:** Active
**Owner:** QA
**Last reviewed:** 2027-01-01
**Applicable Policy IDs:** AUTH-003, AUTH-007, AUTH-013, AUTH-021, AUTH-022, FLOW-014, DATA-003, DATA-004, TEST-002

Berasal dari perbaikan ROLE-FEATURE-AUDIT di PR #294, #296, #302, dan #305, serta SUBTASK-PLANNER-REVIEW. Cara memakai dan mengimpor ada di
[indeks Test Case](README.md).

## Akses dan keanggotaan

### AKS-01 — QA di luar Feature tidak bisa membuka Feature lewat tautan

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** AUTH-013, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Kedua halaman menampilkan akses dibatasi. Judul, Brief, Requirement, dan komentar Feature A tidak terlihat.

1. Masuk sebagai QA B
2. Buka tautan langsung Feature A
3. Buka tautan langsung Subtask Developer di Feature A

### AKS-02 — Developer di luar Feature tidak bisa membuka Feature lewat tautan

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** AUTH-013, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Kedua halaman menampilkan akses dibatasi, tanpa isi Feature A.

1. Masuk sebagai Dev B
2. Buka tautan langsung Feature A
3. Buka tautan langsung Subtask QA di Feature A

### AKS-03 — Pemegang Subtask bisa membaca Feature dan Subtask rekannya

- **Requirement:** REQ-010
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** AUTH-013, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** QA A dan Dev A bisa membaca Feature A beserta semua Subtask-nya.

1. Masuk sebagai QA A, buka Feature A
2. Buka Subtask Developer di Feature A
3. Ulangi sebagai Dev A dan buka Subtask QA

### AKS-04 — Feature yang tidak terkait tidak muncul di Task Hub

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-016, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Feature A dan Subtask-nya tidak muncul di daftar maupun hasil pencarian.

1. Masuk sebagai QA B
2. Buka Task Hub dan cari judul Feature A
3. Ulangi sebagai Dev B

### AKS-05 — PO membaca semua Feature di Workspace

- **Requirement:** REQ-010
- **Jenis:** Positif
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** AUTH-013, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Feature A tampil di daftar dan bisa dibuka lengkap.

1. Masuk sebagai PO
2. Buka Task Hub dan cari Feature A
3. Buka Feature A

### AKS-06 — Orang yang disebut tanpa akses tidak menerima isi komentar

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-189, PR #302
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Data uji:** Komentar: "Kode rahasia uji 7788"
- **Hasil yang diharapkan:** QA B hanya diberi tahu bahwa ia disebut. Judul tugas dan isi komentar tidak tampil.

1. Masuk sebagai PO dan buka Diskusi Feature A
2. Kirim komentar yang menyebut QA B
3. Masuk sebagai QA B dan buka notifikasi

### AKS-07 — Orang di luar Feature tidak bisa mengirim komentar

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-008, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-10 commenting needs read access (K7, RFA-008)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Permintaan ditolak 403 dan komentarnya tidak tersimpan.

1. Kirim permintaan komentar ke Subtask di Feature A memakai sesi QA B
2. Buka Diskusi Subtask itu sebagai PO

### AKS-08 — Peran tidak bisa diubah selama orangnya memegang kerjaan

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-179, PR #305
- **Prasyarat:** Anggota uji memegang satu Subtask yang belum selesai.
- **Data uji:** Anggota uji: QA dengan 1 Subtask belum selesai
- **Hasil yang diharapkan:** Muncul "Alihkan kerjaannya dulu" beserta jumlah kerjaan, tombol Simpan tidak aktif, dan peran tidak berubah.

1. Masuk sebagai Owner dan buka Tim & Akses
2. Klik akses anggota uji di Workspace ini
3. Pilih peran lain

### AKS-09 — Peran bisa diubah setelah kerjaan dialihkan

- **Requirement:** REQ-010
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-179, PR #305
- **Prasyarat:** Anggota uji memegang satu Subtask yang belum selesai, dan ada QA lain di Workspace.
- **Hasil yang diharapkan:** Peran baru tersimpan dan tetap tampil setelah halaman dimuat ulang.

1. Alihkan Subtask anggota uji ke QA lain
2. Buka Tim & Akses, lalu klik akses anggota uji
3. Pilih peran lain dan klik Simpan
4. Muat ulang halaman

### AKS-10 — Batas akses memperingatkan kerjaan yang masih dipegang

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-179, PR #305
- **Prasyarat:** Anggota uji memegang satu Subtask yang belum selesai.
- **Hasil yang diharapkan:** Muncul peringatan jumlah kerjaan yang masih dipegang, dan batas akses tetap tersimpan.

1. Masuk sebagai Owner dan buka akses anggota uji di Tim & Akses
2. Isi Hari terakhir akses
3. Klik Simpan batas

### AKS-11 — Nama pelaksana tetap tampil setelah aksesnya berakhir

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-179, PR #305
- **Prasyarat:** Akses seorang anggota sudah berakhir dan ia pernah memegang Subtask.
- **Hasil yang diharapkan:** Nama pelaksana tampil dengan tanda "(tidak aktif)", bukan "Belum ditugaskan".

1. Masuk sebagai PO
2. Buka Feature yang Subtask-nya dipegang anggota itu
3. Lihat nama pelaksana di daftar Subtask

### AKS-12 — Izin membuat Task tanpa tanggal berakhir 30 hari kemudian

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-002, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-9 permission to create Tasks always ends, 30 days by default (K13, RFA-002)"
- **Prasyarat:** Izin ini belum punya layar.
- **Hasil yang diharapkan:** Izin tersimpan dengan tanggal akhir 30 hari sejak sekarang.

1. Sebagai Owner, kirim permintaan izin membuat Task untuk seorang QA tanpa tanggal akhir
2. Baca daftar izin membuat Task

### AKS-13 — Izin membuat Task dengan tanggal lampau ditolak

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-002, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-9 permission to create Tasks always ends, 30 days by default (K13, RFA-002)"
- **Prasyarat:** Izin ini belum punya layar.
- **Data uji:** Tanggal akhir: kemarin
- **Hasil yang diharapkan:** Permintaan ditolak 400 dan izinnya tidak tersimpan.

1. Sebagai Owner, kirim permintaan izin membuat Task dengan tanggal akhir kemarin
2. Baca daftar izin membuat Task

### AKS-14 — Requirement dan dokumen Feature lain tidak tampil

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-026, RFA-072, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-8 Requirements follow the Features that use them (RFA-026)"
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-8 documents follow the Features they are linked to (RFA-072)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Daftar QA B tidak memuat Requirement dan dokumen yang hanya dipakai Feature A, dan rinciannya ditolak 403. PO melihat semuanya.

1. Dengan sesi QA B, minta daftar Requirement dan daftar dokumen
2. Minta rincian Requirement dan Ringkasan Produk Feature A
3. Ulangi sebagai PO

### AKS-15 — Matriks keterlacakan hanya memuat Feature yang boleh dibaca

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-173, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-8 the traceability matrix shows only readable Features (RFA-173)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** QA B tidak melihat Feature A di matriks, sedangkan PO melihatnya.

1. Dengan sesi QA B, minta matriks keterlacakan Workspace
2. Ulangi sebagai PO

### AKS-16 — Feature Spec tidak terbuka untuk orang di luar Feature

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-025, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-8 the Feature Spec and its questions follow the Feature (RFA-025, K6)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Permintaan Dev B ditolak 403 tanpa isi Spec, sedangkan Dev A berhasil.

1. Dengan sesi Dev B, minta Feature Spec dan pertanyaan Spec milik Feature A
2. Ulangi dengan sesi Dev A

### AKS-17 — Test Case dan hasil uji Feature lain tidak tampil

- **Requirement:** REQ-015
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-073, RFA-082, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-9 Test Cases, runs, activity and sandbox follow the Feature (RFA-073, RFA-082)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Feature A punya Test Case dan hasil uji.
- **Hasil yang diharapkan:** Daftar QA B tidak memuat Test Case dan hasil Feature A, dan rinciannya ditolak 403. QA A bisa membacanya.

1. Dengan sesi QA B, minta daftar Test Case, hasil uji, dan transaksi sandbox Feature A
2. Ulangi dengan sesi QA A

### AKS-18 — Komentar realtime tidak terkirim ke orang yang tidak boleh membaca

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-046, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-11 the live comment stream reaches only people who may read the task (RFA-046)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Aliran Dev B tidak menerima isi komentar. Dev A yang sedang membuka aplikasi menerimanya.

1. Masuk sebagai Dev B di satu browser dan rekam aliran realtime di alat Network
2. Sebagai PO, kirim komentar di Subtask Feature A
3. Periksa aliran Dev B

### AKS-19 — Timeline Tim menyembunyikan judul kerjaan Feature lain

- **Requirement:** REQ-018
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** K8, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-12 the team timeline shows load and dates, titles only when readable (K8)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Subtask Dev A punya tanggal mulai dan tenggat.
- **Hasil yang diharapkan:** Dev B menerima beban dan tanggal kerjaan Dev A tanpa judulnya. PO menerima judulnya.

1. Dengan sesi Dev B, minta timeline kapasitas tim
2. Ulangi sebagai PO

### AKS-20 — Kesiapan rilis gabungan menolak Feature yang tidak terbaca

- **Requirement:** REQ-018
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-095, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-9 combined release readiness refuses Features the reader is not on (RFA-095)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Permintaan QA B ditolak 403, sedangkan QA A berhasil.

1. Dengan sesi QA B, minta kesiapan rilis gabungan yang memuat Feature A
2. Ulangi dengan sesi QA A

### AKS-21 — Temuan kesiapan hanya dari orang yang boleh membaca Feature

- **Requirement:** REQ-013
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-056, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-10 readiness findings need read access (RFA-056)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Permintaan ditolak 403 dan tidak ada temuan baru.

1. Dengan sesi Dev B, kirim temuan kesiapan ke Feature A
2. Buka temuan Feature A sebagai PO

### AKS-22 — Riwayat relasi tidak membocorkan tugas tertutup

- **Requirement:** REQ-011
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-055, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/taskRelationApiIntegration.test.ts` — "relation history never names the other task to someone who cannot open it (RFA-055)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Dev B punya Subtask di Feature lain.
- **Hasil yang diharapkan:** Riwayat mencatat relasi tanpa ID dan judul tugas Feature A.

1. Sebagai PO, hubungkan tugas milik Dev B dengan tugas di Feature A
2. Dengan sesi Dev B, minta riwayat tugasnya sendiri

### AKS-23 — MCP memakai aturan baca yang sama dengan web

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-010, RFA-026, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-13 MCP uses the same rule as the web (RFA-010, RFA-026, RFA-072)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Agent MCP sudah bisa dihubungkan.
- **Hasil yang diharapkan:** QA B tidak menerima isi Feature A, sedangkan QA A menerimanya.

1. Hubungkan agent MCP dengan akun QA B
2. Minta Requirement, dokumen, dan riwayat Feature A
3. Ulangi dengan akun QA A

### AKS-24 — Orang yang aksesnya berakhir tidak bisa diundang lagi dengan peran lain selama ada kerjaan

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-179, PR #305
- **Prasyarat:** Akses seorang QA sudah berakhir dan ia masih memegang Subtask yang belum selesai.
- **Hasil yang diharapkan:** Undangan pertama ditolak dengan alasan masih ada kerjaan. Undangan kedua berhasil.

1. Masuk sebagai Owner dan undang lagi anggota itu dengan peran lain
2. Undang lagi dengan peran yang sama

### AKS-25 — Pengingat harian ke PO hanya dari orang yang boleh membaca Feature

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-041, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-10 only the QA of the Feature uses its daily PO reminder (RFA-041)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Permintaan QA B ditolak 403 dan tidak memakai jatah harian, sehingga QA A tetap bisa mengirim.

1. Dengan sesi QA B, kirim pengingat ke PO untuk Feature A
2. Dengan sesi QA A, kirim pengingat yang sama

### AKS-26 — Riwayat Workspace tidak memuat Feature yang tertutup

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-010, PR #302
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/featureContentAccessIntegration.test.ts` — "AC-7 Workspace activity hides Features the reader is not on (RFA-010)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Riwayat untuk QA B tidak memuat Feature A, sedangkan PO melihatnya.

1. Dengan sesi QA B, minta riwayat aktivitas Workspace
2. Ulangi sebagai PO

## Kerjaan dan peninjauan

### KRJ-01 — QA Feature lain tidak bisa menyetujui kerjaan Developer

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-030, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-1 only a QA holding a QA Subtask in the Feature reviews its Developer work (K9, RFA-030)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Subtask Developer berstatus dalam review.
- **Hasil yang diharapkan:** Kedua permintaan ditolak 403. Status tetap dalam review dan peninjau tetap kosong.

1. Dengan sesi QA B, kirim perubahan status Subtask Developer di Feature A menjadi selesai
2. Ulangi dengan status dikembalikan
3. Buka Subtask itu sebagai PO

### KRJ-02 — QA Feature itu bisa menyetujui kerjaan Developer

- **Requirement:** REQ-011
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-030, PR #305
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Subtask Developer berstatus dalam review, dan semua Test Case di Subtask QA sudah lulus.
- **Hasil yang diharapkan:** Muncul "Pekerjaan Developer disetujui", dan status Subtask Developer menjadi selesai.

1. Masuk sebagai QA A dan buka Subtask QA miliknya di Feature A
2. Di bagian penyelesaian, klik Setujui pada kerjaan Developer
3. Buka Subtask Developer itu

### KRJ-03 — Planner tidak bisa menyelesaikan kerjaan yang belum dikirim

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-031, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-4 a Planner approves Developer work only from review (RFA-031)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Subtask Developer belum dikirim ke QA.
- **Hasil yang diharapkan:** Permintaan ditolak 409 dan status tidak berubah.

1. Dengan sesi PO, kirim perubahan status Subtask Developer menjadi selesai
2. Ulangi sebagai Admin dan Owner

### KRJ-04 — PO bisa menyetujui kerjaan setelah dikirim

- **Requirement:** REQ-011
- **Jenis:** Positif
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-031, RFA-190, PR #305
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Status menjadi selesai dan PO tercatat sebagai peninjau.

1. Masuk sebagai Dev A, kirim Subtask ke QA
2. Masuk sebagai PO, buka halaman Subtask itu, lalu pilih Setujui dan Ya, setujui
3. Buka tab Aktivitas

### KRJ-05 — Subtask tidak bisa dibuat langsung selesai

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-031, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-4 a Subtask is never created past its start (RFA-031)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Data uji:** Status: done, in_review, changes_requested
- **Hasil yang diharapkan:** Ketiga permintaan ditolak 400 dan tidak ada Subtask baru.

1. Sebagai PO, kirim permintaan membuat Subtask dengan status selesai
2. Ulangi dengan status dalam review dan dikembalikan
3. Buka daftar Subtask Feature A

### KRJ-06 — Pelaksana Subtask yang sudah selesai tidak bisa diganti

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-032, PR #305
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A. Satu Subtask sudah selesai.
- **Hasil yang diharapkan:** Pilihan pelaksana terkunci, dengan keterangan untuk membuka kembali Subtask dulu.

1. Masuk sebagai PO dan buka Feature A
2. Buka Subtask yang sudah selesai
3. Coba ganti pelaksananya

### KRJ-07 — Pelaksana bisa diganti setelah Subtask dibuka kembali

- **Requirement:** REQ-011
- **Jenis:** Positif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-032, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-5 a reopened Subtask can change its assignee (RFA-032)"
- **Prasyarat:** Satu Subtask Developer sudah selesai, dan ada Developer lain dengan spesialisasi yang cocok.
- **Hasil yang diharapkan:** Pelaksana baru tersimpan.

1. Dengan sesi PO, ubah status Subtask yang selesai menjadi sedang dikerjakan
2. Ganti pelaksananya

### KRJ-08 — Subtask QA hanya bisa diberikan ke anggota QA

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-033, PR #305
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Daftar pelaksana hanya berisi anggota QA. Owner, Admin, PO, dan Developer tidak ditawarkan.

1. Masuk sebagai Owner dan buka Feature A
2. Buat Subtask dengan area QA
3. Buka daftar pelaksana
4. Ulangi pada Subtask QA yang sudah ada

### KRJ-09 — Ringkasan Produk tidak bisa diubah lewat jalur dokumen biasa

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-074, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-3 the Product Brief changes only through its own path (RFA-074)"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Kedua permintaan ditolak 400. Ringkasan Produk tetap tertaut dan versinya tidak berubah.

1. Dengan sesi Owner, kirim versi baru Ringkasan Produk lewat jalur dokumen biasa
2. Kirim permintaan melepasnya dari Feature A

### KRJ-10 — QA Feature lain tidak bisa melepas dokumen dan Ringkasan Produk

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-074, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-3 the Product Brief changes only through its own path (RFA-074)"
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-3 QA links documents only on a Feature they work on"
- **Prasyarat:** Feature A punya Subtask Developer (Dev A) dan Subtask QA (QA A). QA B dan Dev B anggota Workspace yang sama, tanpa Subtask di Feature A.
- **Hasil yang diharapkan:** Semua permintaan ditolak 403. Ringkasan Produk dan dokumen Feature A tetap tertaut.

1. Dengan sesi QA B, kirim permintaan melepas Ringkasan Produk dari Feature A
2. Kirim permintaan melepas dan menautkan dokumen lain di Feature A
3. Buka Feature A sebagai PO

### KRJ-11 — Kerjaan yang dikembalikan bisa diperbaiki lalu dikirim ulang

- **Requirement:** REQ-011
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-190, RFA-191
- **Prasyarat:** Satu Subtask Developer milik Dev A sedang dalam review QA.
- **Hasil yang diharapkan:** Tombol kirim PO tidak aktif sebelum catatan diisi. Dev A membaca catatan itu sebelum dan selama memperbaiki, lalu Subtask kembali ke Review QA tanpa pesan galat.

1. Masuk sebagai PO, buka halaman Subtask itu, lalu pilih Minta perbaikan
2. Tulis catatan dan pilih Kembalikan ke Developer
3. Masuk sebagai Dev A, buka Subtask itu, lalu pilih Mulai perbaikan
4. Centang semua Selesai jika dan pilih Kirim ulang ke QA

### KRJ-12 — PO membuka kembali Subtask yang selesai, lalu mengganti pelaksananya

- **Requirement:** REQ-011
- **Jenis:** Positif
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-190
- **Prasyarat:** Satu Subtask Developer sudah selesai, dan ada Developer lain dengan spesialisasi yang cocok.
- **Hasil yang diharapkan:** Subtask tidak bisa dibuka kembali tanpa alasan. Setelah dibuka, statusnya Dikerjakan, alasannya tampil di halaman, dan pelaksana baru tersimpan.

1. Masuk sebagai PO, buka halaman Subtask itu, lalu pilih Buka kembali
2. Tulis alasan dan pilih Buka kembali Subtask
3. Buka Feature-nya dan ganti pelaksana Subtask itu

### KRJ-13 — PO dan Admin tidak bisa menyetujui kerjaannya sendiri

- **Requirement:** REQ-011
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-190
- **Tes otomatis:** `apps/web/src/pages/__tests__/SubtaskWorkPage.test.tsx` — "blocks self-approval for PO and Admin, as the server does"
- **Prasyarat:** Satu Subtask Developer dengan PO sebagai pelaksana, sedang dalam review QA.
- **Hasil yang diharapkan:** Tombol Setujui tidak ada dan halaman menjelaskan bahwa orang lain yang harus menyetujui.

1. Buka halaman Subtask itu sebagai PO

## Draf Test Case

### TCD-01 — QA Feature lain tidak bisa mengubah draf Test Case

- **Requirement:** REQ-015
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Otomatis
- **Asal:** RFA-067, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-2 only the QA of the Feature edits its draft Test Cases (K9, RFA-067)"
- **Prasyarat:** Feature A punya Subtask QA yang dipegang QA A dan satu draf Test Case. QA B tidak punya Subtask QA di Feature A.
- **Hasil yang diharapkan:** Kedua permintaan ditolak 403. Judul dan Acceptance Criteria tidak berubah.

1. Dengan sesi QA B, kirim perubahan judul draf Test Case Feature A
2. Kirim perubahan Acceptance Criteria pada draf itu
3. Buka draf sebagai QA A

### TCD-02 — QA Feature itu bisa mengubah draf Test Case

- **Requirement:** REQ-015
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-067, PR #305
- **Prasyarat:** Feature A punya Subtask QA yang dipegang QA A dan satu draf Test Case. QA B tidak punya Subtask QA di Feature A.
- **Hasil yang diharapkan:** Judul dan Acceptance Criteria yang baru tersimpan.

1. Masuk sebagai QA A dan buka draf Test Case Feature A
2. Ubah judul dan pilih satu Acceptance Criteria
3. Simpan, lalu muat ulang halaman

### TCD-03 — Draf yang belum dipakai Feature hanya bisa diubah pembuatnya

- **Requirement:** REQ-015
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-067, PR #305
- **Tes otomatis:** `apps/api/src/modules/tasks/__tests__/workMutationRolesIntegration.test.ts` — "AC-2 a draft without a Feature belongs to its author"
- **Prasyarat:** QA B membuat draf untuk Requirement yang belum ditautkan ke Feature mana pun.
- **Hasil yang diharapkan:** Permintaan QA A ditolak 403, sedangkan permintaan QA B berhasil.

1. Dengan sesi QA A, kirim perubahan judul draf milik QA B
2. Dengan sesi QA B, kirim perubahan judul yang sama

## Hapus permanen

### HPS-01 — Workspace berisi kerjaan terhapus lengkap

- **Requirement:** REQ-010
- **Jenis:** Positif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-100, PR #294
- **Prasyarat:** Workspace uji buatan sendiri. Jangan memakai Workspace kerja, karena penghapusan tidak bisa dibatalkan.
- **Data uji:** Folder, tiket, Requirement, Feature, dua Subtask, siklus uji, Bug yang diuji ulang, Rilis dengan Bug production
- **Hasil yang diharapkan:** Muncul "Workspace dihapus permanen." Workspace hilang dari daftar, tautan lamanya tidak terbuka, dan Workspace lain tidak berubah.

1. Masuk sebagai Owner dan buka Zona Bahaya di Pengaturan Workspace
2. Arsipkan Workspace
3. Klik Hapus Permanen, ketik nama Workspace, lalu konfirmasi
4. Buka daftar Workspace dan tautan lama ke Workspace itu

### HPS-02 — Hapus permanen menuntut nama Workspace yang persis

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-100, PR #294
- **Prasyarat:** Workspace uji buatan sendiri. Jangan memakai Workspace kerja, karena penghapusan tidak bisa dibatalkan.
- **Data uji:** Nama: "nama yang salah"
- **Hasil yang diharapkan:** Tombol konfirmasi Hapus Permanen tetap tidak aktif dan Workspace tidak terhapus.

1. Masuk sebagai Owner dan buka Zona Bahaya Workspace yang sudah diarsipkan
2. Klik Hapus Permanen dan ketik nama yang salah

### HPS-03 — Admin tidak ditawari hapus permanen

- **Requirement:** REQ-010
- **Jenis:** Negatif
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-100, PR #294
- **Prasyarat:** Workspace uji buatan sendiri. Jangan memakai Workspace kerja, karena penghapusan tidak bisa dibatalkan.
- **Hasil yang diharapkan:** Tombol Hapus Permanen tidak tampil.

1. Masuk sebagai Admin
2. Buka Pengaturan Workspace yang sudah diarsipkan

### HPS-04 — Setelah menghapus, Owner keluar dari Zona Bahaya

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Tinggi
- **Dijalankan:** Manual
- **Asal:** RFA-188, PR #296
- **Prasyarat:** Workspace uji buatan sendiri. Jangan memakai Workspace kerja, karena penghapusan tidak bisa dibatalkan. Owner punya Workspace lain.
- **Hasil yang diharapkan:** Task Hub terbuka. Tombol "Arsipkan Workspace" milik Workspace lain tidak tampil, juga setelah menekan Kembali.

1. Hapus permanen Workspace uji
2. Perhatikan halaman yang terbuka
3. Tekan tombol Kembali di browser

### HPS-05 — Test Case tindak lanjut Bug production tidak bisa dihapus permanen

- **Requirement:** REQ-015
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-100, PR #294
- **Prasyarat:** Sebuah Test Case tercatat sebagai tindak lanjut Bug production.
- **Hasil yang diharapkan:** Penghapusan ditolak dengan alasan yang jelas, dan Test Case tetap ada.

1. Coba hapus permanen Test Case yang menjadi tindak lanjut Bug production
2. Buka lagi Test Case itu

### HPS-06 — Requirement yang kriterianya dipakai Test Case tidak bisa dihapus permanen

- **Requirement:** REQ-013
- **Jenis:** Negatif
- **Prioritas:** Sedang
- **Dijalankan:** Manual
- **Asal:** RFA-100, PR #294
- **Prasyarat:** Sebuah Test Case memakai Acceptance Criteria Requirement itu.
- **Hasil yang diharapkan:** Penghapusan ditolak dengan alasan yang jelas, dan Requirement tetap ada.

1. Buka Requirement yang Acceptance Criteria-nya sudah dipilih di Test Case
2. Klik Hapus permanen dan konfirmasi

### HPS-07 — Semua folder Google Drive milik Workspace ikut terhapus

- **Requirement:** REQ-010
- **Jenis:** Batas
- **Prioritas:** Sedang
- **Dijalankan:** Otomatis
- **Asal:** RFA-153, PR #294
- **Tes otomatis:** `apps/api/src/services/__tests__/googleDriveWorkspaceDeletion.test.ts` — "removes every folder of the Workspace and no other folder"
- **Prasyarat:** Workspace uji buatan sendiri. Jangan memakai Workspace kerja, karena penghapusan tidak bisa dibatalkan. Layar belum punya unggah lampiran.
- **Hasil yang diharapkan:** Semua folder milik Workspace itu tidak ada lagi, termasuk bila foldernya ganda.

1. Unggah satu lampiran lewat API
2. Arsipkan lalu hapus permanen Workspace
3. Periksa Google Drive aplikasi
