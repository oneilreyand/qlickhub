# QUICK — CALM-BLUE-ACCENT Warna utama biru teduh

**Status:** Disetujui
**WRA:** 3/16 — satu layer (tampilan web), tetapi terlihat di semua halaman; contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `UI-001`, `UI-003`, `UI-005`, `SDLC-001`

## Problem

- Gejala: ada keluhan warna aplikasi membuat mata sakit.
- Bukti: `#B1E743` ditulis sekitar 600 kali di `apps/web/src`; teks `stone-400` di atas putih 2,5:1 (juga RFA-162).
- Penyebab: dugaan terkuat adalah lime menyala di tema gelap; tema dan halaman yang dikeluhkan belum dikonfirmasi pelapor.

## Perubahan

- File/path: `apps/web/postcss.calm-blue.js`, `apps/web/postcss.config.js`, `apps/web/src/calm-colors.css`, `apps/web/src/main.tsx`, `OverviewStoreDashboard.tsx`, `MermaidViewer.tsx`, ADR-060, UI §4, `AGENTS.md`.
- Bukan scope: mengganti kelas di komponen menjadi token, teks peringatan amber di tema terang (3,2:1), tema mengikuti perangkat.

## Acceptance Criteria → bukti

| AC                                                                         | Bukti yang dibutuhkan (E-level) | Perintah / observasi                             |
| -------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------ |
| AC-1 Tidak ada lime yang tampil di enam halaman utama, dua tema            | E4 lokal                        | Playwright, warna hasil hitungan browser         |
| AC-2 Teks sekunder dan teks di atas biru tidak lebih buruk dari sebelumnya | E4 lokal                        | Kontras dihitung per elemen, sebelum dan sesudah |
| AC-3 Tidak ada gulir samping baru di ponsel, tablet, dan desktop           | E4 lokal                        | Playwright 390, 820, dan 1280 px                 |
| AC-4 Status tetap dapat dibedakan; "Selesai" emerald                       | E4 lokal                        | Tangkapan layar Beranda                          |
| AC-5 Perilaku tidak berubah                                                | E2                              | `npm --prefix apps/web run test`                 |

## Approval Window

- Task / baseline: CALM-BLUE-ACCENT @ `cde90827`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test → push → PR; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR diserahkan

**Disetujui:** Owner melalui chat, 2026-12-30 ("pr. langsung saja"), mencakup push dan PR. Warna akhir disetujui lewat label `owner-approved` dan merge oleh Owner.

## Hasil

- Playwright lokal (PostgreSQL uji, data seed, role PO), enam halaman, dua tema, 1280/820/390 px: 0 elemen berwarna lime dan 0 gulir samping. Tangkapan Beranda gelap 1280 px diambil saat halaman masih memuat; halaman itu terperiksa di 820 dan 390 px.
- Kontras 1280 dan 390 px, sebelum → sesudah: teks di bawah 4,5:1 di Beranda terang 17 → 3, Task Hub gelap 9 → 0, Subtask gelap 7 → 1. Tidak ada halaman yang memburuk.
- `npm --prefix apps/web run test`: 1.216 lulus, 0 gagal. `npm run validate` dan build web: exit 0.
- Tier 2 karena mengubah `AGENTS.md` dan ADR.
- Gap: Leader Hub, Rilis, Tiket, dan diagram Mermaid belum dilihat di browser; role lain belum diuji; pelapor keluhan belum mengonfirmasi.
