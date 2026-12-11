# E2E-BROWSER-COVERAGE — Tahap 4: Build Phase 01

**Status:** Berjalan

## 1. Approval Window

Owner menyetujui plan `E2E-BROWSER-COVERAGE`, 2026-11-19; baseline `e9fe34c1e3780c618ace8450df0be77e4abdf59e`; berlaku sampai 2026-12-03 23:59 WIB. Scope terbatas pada spec/support E2E, folder dokumen ini, satu laporan, dan satu TODO entry. Owner kemudian menyetujui satu baris katalog di `docs/features/FEATURE_CATALOG.md` untuk memenuhi gate dokumentasi.

## 2. Log perubahan

Auth/deep link/reset URL, folder, Workspace, Task Hub, dan laporan ditambah ke spec browser. Tidak ada code runtime produk atau kontrak baru.

## 3. Pemeriksaan yang dijalankan

Playwright `--list` menemukan 62 test; `npm run docs:check` dan `npm run docs:completeness` lulus. Agy menjalankan full browser suite pada PostgreSQL disposable dengan 81 migrasi kanonikal: 51 lulus, 10 gagal, 1 skip; semua 16 instans test baru lulus. Satu spec lama disinkronkan pada indikator kesiapan QA setelah trace menunjukkan tombol yang aktif juga mengizinkan penolakan. Rerun terfokus masih berjalan; lihat `testing.md` dan laporan untuk hasil akhir.

## 4. Deviasi dari rencana

Antigravity dijalankan melalui CLI `agy` pada checkout yang sama. Kegagalan awal browser karena Chromium belum terpasang diselesaikan dengan instalasi browser Playwright; tidak ada perubahan dependency repository.

## 5. Hasil

Kandidat memiliki bukti runtime Agy, tetapi G5 belum Accepted karena sepuluh kegagalan spec lama desktop dan 64 gap katalog.

**Pembaruan 2026-12-01:** Owner menyetujui baseline pindah ke `main` (PR #154, `5c0b4cf`) dan window diperpanjang sampai 2026-12-17 23:59 WIB untuk menjalankan ulang suite penuh dan triase 10 kegagalan spec lama (T1).

**Pembaruan 2026-12-07 (triase T1):** suite penuh dijalankan ulang oleh Claude pada `main` @ `e4dbaa4` (PostgreSQL 16 disposable, 88 migrasi, Chromium desktop + iPhone 13): **65 lulus, 0 gagal, 1 skip** (alur SDLC penuh di ponsel, disengaja), exit 0, 12,8 menit. Kesepuluh instans yang gagal pada run Agy (`qa-page-work` D/F/E, `qa-role-isolation` non-assignee, enam varian `subtask-feature-schedule`) lulus. Untuk memastikan tidak flaky, tiga file itu plus `leader-hub.spec.ts` diulang `--repeat-each=3` di desktop: **54/54 lulus**, exit 0, 6,0 menit. Kesimpulan triase: tidak ada akar bug produk; kegagalan Agy konsisten dengan gangguan environment yang berawal dari commit impor CSV yang tidak merespons, sesuai catatan trace 2026-11-19 (Vite root tetap 200, request API berikutnya timeout). Tidak ada ekspektasi test yang diubah. Spec baru `leader-hub.spec.ts` (6 instans) menambah bukti E4 Leader Hub. 64 gap katalog tetap terbuka untuk slice terpisah.
