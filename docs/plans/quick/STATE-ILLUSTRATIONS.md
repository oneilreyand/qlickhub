# QUICK — STATE-ILLUSTRATIONS Ilustrasi untuk halaman kosong

**Status:** Disetujui
**WRA:** 2/16 — satu layer (tampilan web); contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `UI-001`, `UI-003`, `UI-005`, `SDLC-001`

## Problem

- Gejala: halaman utama yang kosong masih memakai ikon kecil, sedangkan Task Hub dan Diskusi sudah berilustrasi.
- Bukti: 23 pemakaian `EmptyState` tanpa ilustrasi; halaman 404 memakai gambar yang sama dengan kesalahan aplikasi.
- Penyebab: `EmptyState` hanya menerima alamat gambar, dan tidak ada yang mengisinya.

## Perubahan

- File/path: `atoms/IllustrationStateScenes.tsx`, `atoms/IllustrationParts.tsx`, `EmptyState.tsx`, `ErrorBoundary.tsx`, halaman pemakai, `index.css`, `calm-colors.css`, label "Hari Ini" di `TaskTimelineView.tsx`.
- Bukan scope: panel di dalam halaman, panduan awal, dan peringatan sesi.

## Acceptance Criteria → bukti

| AC                                                                                           | Bukti yang dibutuhkan (E-level) | Perintah / observasi            |
| -------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------- |
| AC-1 Tugas Saya, Bug, Tiket, Rilis, Ikhtisar, Hambatan, 404, dan email terkirim berilustrasi | E4 lokal                        | Tangkapan layar halaman         |
| AC-2 Judul keadaan kosong tetap menjadi nama bagi pembaca layar                              | E2                              | `EmptyState.test.tsx`           |
| AC-3 Tidak ada gulir samping di 390 px                                                       | E4 lokal                        | Playwright                      |
| AC-4 Teks peringatan amber di tema terang minimal 4,5:1                                      | E1                              | `amber.700` di atas putih 5,0:1 |

## Approval Window

- Task / baseline: STATE-ILLUSTRATIONS @ `81737a0b`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test → push → PR; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR diserahkan

**Disetujui:** Owner melalui chat, 2026-12-30, setelah melihat daftar delapan ilustrasi ("coba buatkan").

## Hasil

- `npm --prefix apps/web run test`: 1.219 lulus, 0 gagal.
- Playwright lokal (PostgreSQL uji): Rilis, 404, Feature 404, Kanban, dan Jadwal sebagai PO; Tiket dan triase Bug sebagai QA; Lupa kata sandi. Tidak ada gulir samping di 390 px pada halaman setelah login. Semua animasi berhenti dalam lima detik.
- Gap: Tugas Saya kosong dan Leader Hub dilihat sebagai adegan terpisah, belum di halaman aslinya, karena data uji berisi pekerjaan dan tidak punya akun Owner.
