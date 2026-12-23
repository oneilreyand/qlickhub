# TEST-CASE-LIST-REQUESTS — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Applicable Policy IDs:** SDLC-001, PERF-001, UI-001

## 1. Masalah

Halaman Subtask QA mengirim dua permintaan per Test Case hanya untuk mengetahui kode AC, dan
mengulangnya setiap kali satu Test Case diaktifkan. Batas permintaan cepat habis, lalu halaman lain
ikut gagal dimuat.

## 2. Bukti masalah

| Bukti                                                                                         | Sumber                                                                            | Level |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----- |
| "Sisa kuota: 0 dari 100" muncul dua kali saat 15 draf dilengkapi satu per satu dengan akun QA | Browser, Production, 2026-12-23 22:30–22:38 WIB                                   | E4    |
| 16 Test Case: membuka halaman 50 permintaan, satu kali Aktifkan 39                            | Browser terhadap API dan PostgreSQL lokal @ `29533e66`                            | E3    |
| Batas 100 permintaan per 5 menit dihitung per alamat IP, jadi satu kantor berbagi kuota       | `rateLimit.ts` @ `29533e66`                                                       | E1    |
| Saat halaman buat, ubah, atau jalankan Test Case gagal dimuat, "Coba Lagi" membuka Tugas Saya | `TestCaseNewPage.tsx`, `TestCaseEditPage.tsx`, `TestCaseRunPage.tsx` @ `29533e66` | E1    |

## 3. Siapa yang terdampak

| Role  | Situasi                                                      | Seberapa sering                           | Dampak                                                                   |
| ----- | ------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------ |
| QA    | Mengaktifkan atau mengubah beberapa Test Case berturut-turut | Setiap Subtask QA dengan banyak Test Case | Tertahan sampai kuota kembali; mengaktifkan 15 draf butuh 636 permintaan |
| Semua | Memakai jaringan yang sama dengan QA itu                     | `unknown`                                 | Kuotanya ikut terpakai                                                   |

## 4. Bila tidak dikerjakan

QA tertahan setelah sekitar tiga kali Aktifkan, dan makin berat bila Test Case bertambah.

## 5. Metrik sukses

Membuka halaman dan mengaktifkan 15 draf berturut-turut tetap di bawah 100 permintaan, dan jumlahnya
tidak bertambah mengikuti jumlah Test Case yang tampil.

## 6. Batasan dan di luar scope

Batas permintaan API, cara menghitungnya per IP, aturan aktivasi, dan hak akses tidak berubah.
