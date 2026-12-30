# QUICK — SVG-ILLUSTRATIONS Ilustrasi baru bertokoh dan bergerak

**Status:** Disetujui
**WRA:** 3/16 — tampilan web dan satu alamat gambar di email; contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `UI-001`, `UI-003`, `UI-005`, `SDLC-001`

## Problem

- Gejala: ilustrasi masih hijau, tidak searah dengan warna biru aplikasi, dan tidak tampil di tema gelap.
- Bukti: delapan ilustrasi di Cloudinary berukuran 1,0–1,5 MB; gambar Diskusi kosong sudah hilang (HTTP 404).
- Penyebab: gambar raster dengan latar putih yang disimpan di luar repo.

## Perubahan

- File/path: `atoms/Illustration.tsx`, `atoms/Character.tsx`, `index.css`, `tailwind.config.js` (`skin`), delapan komponen pemakai dan `LoginPage.tsx`, `emailService.ts`, `apps/web/public/` (ikon aplikasi, gambar email), UI SSoT.
- Bukan scope: gambar unggahan pengguna, foto profil, dan gambar di dokumen repo.

## Acceptance Criteria → bukti

| AC                                                                             | Bukti yang dibutuhkan (E-level) | Perintah / observasi                              |
| ------------------------------------------------------------------------------ | ------------------------------- | ------------------------------------------------- |
| AC-1 Tidak ada lagi ilustrasi dari Cloudinary di kode produksi                 | E1                              | Pencarian `res.cloudinary.com` di `apps/*/src`    |
| AC-2 Ilustrasi tampil di tema terang dan gelap                                 | E4 lokal                        | Tangkapan layar delapan adegan dan halaman login  |
| AC-3 Gerakan berhenti dalam lima detik dan mati untuk `prefers-reduced-motion` | E4 lokal                        | Jumlah animasi berjalan dihitung di browser       |
| AC-4 Gambar tetap punya nama untuk pembaca layar                               | E2                              | `Illustration.test.tsx` dan test komponen pemakai |

## Approval Window

- Task / baseline: SVG-ILLUSTRATIONS @ `d2cdeb6`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test → push → PR; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR diserahkan

**Disetujui:** Owner melalui chat, 2026-12-30: meminta ilustrasi SVG baru, lalu meminta tokoh dan animasi.

## Hasil

- `npm --prefix apps/web run test`: 1.219 lulus, 0 gagal. Test yang memeriksa alamat gambar Cloudinary dan gambar cadangannya diganti, karena SVG tidak lagi dimuat dari jaringan.
- Browser lokal: halaman login 1440 dan 390 px tanpa gulir samping; seluruh animasi berhenti setelah lima detik.
- Gap: halaman selain login dilihat sebagai adegan terpisah, belum di halaman aslinya. Email belum dikirim ke kotak masuk sungguhan; gambarnya baru tersedia setelah deploy.
