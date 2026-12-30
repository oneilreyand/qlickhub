# QUICK — LOGIN-CAROUSEL Karusel ilustrasi login

**Status:** Disetujui
**WRA:** 2/16 — satu halaman web; contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `UI-001`, `UI-003`, `UI-005`, `SDLC-001`

## Problem

- Gejala: Owner kurang puas dengan ilustrasi login.
- Bukti: permintaan Owner di chat 2026-12-31.
- Penyebab: hanya satu adegan, dan bagian bawahnya tertutup teks pada layar pendek.

## Perubahan

- File/path: `organisms/LoginShowcase.tsx`, `atoms/IllustrationLoginScenes.tsx`, `atoms/Illustration.tsx`, `LoginPage.tsx`, `index.css`, UI SSoT.
- Bukan scope: teks dan formulir login. Di ponsel hanya satu gambar, tanpa karusel.

## Acceptance Criteria → bukti

| AC                                                                       | Bukti yang dibutuhkan (E-level) | Perintah / observasi     |
| ------------------------------------------------------------------------ | ------------------------------- | ------------------------ |
| AC-1 Empat gambar bergantian dan kembali ke awal                         | E2                              | `LoginShowcase.test.tsx` |
| AC-2 Dapat dijeda dan dipilih; mulai jeda untuk `prefers-reduced-motion` | E2                              | `LoginShowcase.test.tsx` |
| AC-3 Gambar tidak tertutup teks pada layar pendek                        | E4 lokal                        | 1440×900 dan 1366×700 px |
| AC-4 Tidak ada gulir samping di ponsel                                   | E4 lokal                        | 390 px                   |

## Approval Window

- Task / baseline: LOGIN-CAROUSEL @ `b00d05a5`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test → push → PR; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR diserahkan

**Disetujui:** Owner melalui chat, 2026-12-31: meminta keempat pilihan gambar dipakai sebagai karusel beranimasi.

## Hasil

- `npm --prefix apps/web run test`: 1224 lulus, 0 gagal.
- Browser lokal: keempat gambar bergantian; semua gerakan berhenti saat dijeda; 1440×900, 1366×700, dan 390 px tanpa gulir samping.
