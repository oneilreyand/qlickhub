# QUICK — THREE-STATUS-COLORS Tiga warna saja

**Status:** Disetujui
**WRA:** 4/16 — satu layer (tampilan web), tetapi arti warna berubah di semua halaman; contract, data, dan izin tidak berubah
**Applicable Policy IDs:** `UI-001`, `UI-003`, `UI-005`, `SDLC-001`

## Problem

- Gejala: tampilan memakai terlalu banyak warna; Owner ingin 2–3 warna saja.
- Bukti: emerald 485 pemakaian di 64 file, selain amber, dua jenis merah, sky, blue, indigo, purple, cyan, teal, dan orange.
- Penyebab: area, role, jenis dokumen, dan hiasan ikut diberi warna, bukan hanya status.

## Perubahan

- File/path: `apps/web/tailwind.config.js`, `apps/web/src/index.css`, `Badge.tsx`, label area, garis waktu, grafik Subtask, Kanban, ikon folder, tombol hasil uji, ADR-061, UI §4, `AGENTS.md`.
- Bukan scope: mengganti nama kelas lama (`emerald-*`, `#B1E743`) menjadi token.

## Acceptance Criteria → bukti

| AC                                                         | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                      |
| ---------------------------------------------------------- | ------------------------------- | --------------------------------------------------------- |
| AC-1 Tidak ada warna selain biru, amber, rose, dan abu-abu | E4 lokal                        | Playwright, rona setiap elemen dihitung                   |
| AC-2 Area tetap dapat dibedakan tanpa warna                | E4 lokal                        | Label tertulis di daftar, Kanban, grafik, dan garis waktu |
| AC-3 Tidak ada gulir samping baru                          | E4 lokal                        | Playwright 1280, 820, dan 390 px                          |
| AC-4 Perilaku tidak berubah                                | E2                              | `npm --prefix apps/web run test`                          |

## Approval Window

- Task / baseline: THREE-STATUS-COLORS @ `24f12e13`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test → push → PR; merge menunggu Owner
- Masa berlaku dan stop condition: sampai PR diserahkan

**Disetujui:** Owner melalui chat, 2026-12-30: meminta 2–3 warna, melihat gambarannya, lalu memilih "selesai warna biru juga". Merge menunggu label `owner-approved`.

## Hasil

- Playwright lokal (PostgreSQL uji, data seed, role PO), sepuluh halaman, dua tema, 1280/820/390 px: tidak ada rona lain dan tidak ada gulir samping. Kanban, Jadwal, dan garis waktu Subtask dilihat di 1280 px.
- `npm --prefix apps/web run test`: 1.216 lulus, 0 gagal. `npm run validate` dan build web: exit 0.
- Tiga ekspektasi test diubah karena label BE dan QA kini abu-abu (ADR-061 butir 3).
- Gap: data uji tidak punya pekerjaan berstatus selesai, jadi badge Selesai belum dilihat di halaman nyata. Leader Hub, Tiket, dan role selain PO belum dilihat. Kontras kurang yang tersisa: label "Hari Ini" putih di atas amber (2,1:1) dan teks amber di tema terang (3,1–3,2:1).
