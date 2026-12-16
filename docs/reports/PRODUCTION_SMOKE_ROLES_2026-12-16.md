# Smoke test Production terautentikasi per role — 2026-12-16

## Task

Menjalankan smoke test terautentikasi di Production sebagai Owner, Admin sementara, QA, dan
Developer untuk item TODO yang tinggal verifikasi Production: `ONBOARDING-WORKSPACE-ROLE` (#198),
`TASK-READ-ACCESS`, `FEATURE-REFERENCES-MEDIA` (F2), `UI-WORKSPACE-REFRESH` (AC-1.1, AC-2.1,
AC-2.2), `QA-DESK-SIMPLIFY` (E4), dan `RELEASE-DEADLOCK-A1-A2` (E4). Laporan ini adalah
bukti/status, bukan penerimaan G6 (`DOC-003`, `DOC-004`, `TEST-001`).

## Otorisasi dan batas

- Owner, chat 2026-12-16: smoke Production boleh mengubah peran akun sementara lalu
  mengembalikannya; boleh mengganti akun di browser; boleh memulai ulang lalu menyelesaikan
  onboarding akun QA yang dijadikan Admin sementara.
- Sesi: pemilik akun mengetik kata sandi di kartu login aplikasi Claude; agent tidak melihat atau
  memasukkan kredensial. Skrip halaman tidak tersedia setelah login, jadi semua langkah lewat UI dan
  GET yang dibuka langsung di tab terautentikasi.
- Target: `https://qlickhub.vercel.app`, `main` @ `3b33e14d` (#199). Health check 16:25 WIB: `ok`,
  database `connected`, 92 migrasi.
- Data: Workspace `essential`. Feature acuan `[UJI F1F2] Jadwal subtask dan referensi`
  (`2d7630a8-…`; Subtask QA milik Mandor Reyand 01, Subtask BE milik Mandor Reyand) dan
  `Validasi jadwal F1 — 9 Nov 2026` (`5194604b-…`; satu Subtask BE tanpa assignee).

## Hasil

| Item                             | Langkah                                                                                | Hasil di Production                                                                                                                                                                                                                  | Role                   |
| -------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| UI-WORKSPACE-REFRESH AC-1.1      | Ganti Dark → Light, reload; lalu Light → Dark, reload                                  | Tema tersimpan diterapkan sejak skeleton/spinner pertama; pilihan Dark dipulihkan                                                                                                                                                    | Owner                  |
| UI-WORKSPACE-REFRESH AC-2.1      | Task Hub: cari `kosan`, pindah Daftar → Kanban → Jadwal → Daftar                       | `q=kosan` tetap di URL dan hasil (1 Feature) di ketiga view                                                                                                                                                                          | Owner                  |
| UI-WORKSPACE-REFRESH AC-2.2      | Task Hub dan detail Feature pada 375×812 dan 768×1024                                  | Tanpa overflow horizontal halaman; header/drawer tidak menutup aksi. Pada 768 px tabel Task Hub digeser di dalam kartunya (kolom Delivery & Rilis, Status)                                                                           | Owner                  |
| ONBOARDING-WORKSPACE-ROLE (#198) | Mandor Reyand 01 (QA) dijadikan Admin sementara → login → Mulai Ulang Onboarding       | Langkah 1: "Workspace Owner & Admin", label "Governance & Management"; langkah 3: "Peran Anda di Tim: Admin"; teks "Quality Assurance (QA Engineer)" tidak muncul. Onboarding diselesaikan lagi; peran dikembalikan ke QA oleh Owner | Admin sementara, Owner |
| TASK-READ-ACCESS AC-1/AC-4/AC-6  | GET detail, `links`, `comments`, `product-brief`, `activity` pada `Validasi jadwal F1` | Semua 403 `FORBIDDEN`; UI: "Akses Feature dibatasi"                                                                                                                                                                                  | QA, Developer          |
| TASK-READ-ACCESS AC-2            | GET `links`, `comments`, `product-brief` pada `[UJI F1F2]`                             | 200 dengan data                                                                                                                                                                                                                      | QA, Developer          |
| F2 hanya-lihat                   | Tahap PRD `[UJI F1F2]`: Referensi & Media                                              | 5 tautan + galeri tampil; hanya "Buka Tautan", "Buka URL", "Perbesar"; tanpa tambah/ubah/hapus                                                                                                                                       | QA, Developer          |
| F1 / UXP-5                       | Tahap Task `[UJI F1F2]`                                                                | Hanya "Lihat detail" dan "Lihat semua" (tanpa "Edit detail", "+ Subtask")                                                                                                                                                            | QA, Developer          |
| RELEASE-DEADLOCK A2              | Halaman kerja Subtask QA                                                               | Gate menampilkan "Bug belum terverifikasi"                                                                                                                                                                                           | QA                     |
| RELEASE-DEADLOCK A1 (E4)         | Catat Persetujuan QA = Tolak                                                           | **Tidak dapat diuji**: halaman menyatakan penolakan baru bisa dicatat setelah versi yang diuji ditetapkan; Brief Feature uji masih Draft, belum ada baseline                                                                         | QA                     |
| QA-DESK-SIMPLIFY (E4)            | + Test Case                                                                            | **Tidak dapat diuji**: form menyatakan Feature belum punya acceptance criteria aktif; tidak ada yang disimpan                                                                                                                        | QA                     |

## Perubahan data Production

- Peran Mandor Reyand 01 di `essential`: QA → Admin → QA (tercatat di log aktivitas Tim & Akses).
- Onboarding Mandor Reyand 01: dimulai ulang lalu diselesaikan lagi.
- Tema akun Owner: Dark → Light → Dark.
- Tidak ada data kerja yang dibuat, diubah, atau dihapus.

## Gap

- E4 `RELEASE-DEADLOCK-A1-A2` (A1) dan `QA-DESK-SIMPLIFY` butuh Feature uji dengan Brief disetujui,
  Requirement + AC aktif, dan baseline kesiapan. Menyiapkannya adalah perubahan data oleh PO/Owner.
