# QUICK — HEADER-320-OVERFLOW Header aplikasi dan tombol periode Alur & Kualitas muat di layar 320 px

**Status:** Disetujui
**WRA:** 1/16 — lapisan 1 (web saja, dua komponen); coupling, data, kontrak, otorisasi dan rilis 0.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: di lebar 320 px halaman bisa digeser ke samping.
- Bukti (Playwright 320×700, `main` @ `e4dbaa4`, dev DB lokal, 2026-12-07): `scrollWidth` 322 di `/work` dan 321 di `/my-report`, dengan elemen yang melewati tepi `header > div.flex.items-center.gap-2` (tombol profil, `right` 322); 337 di `/leader-hub?tab=quality`, dengan tombol periode `min-h-[40px] flex-1 rounded-full px-4` (`right` 337).
- Penyebab (terbukti): di `components/layout/Header.tsx`, label bagian tidak bisa menyusut (tanpa `min-w-0`/`truncate`), sehingga label panjang ditambah tombol kanan melebihi 288 px. Di `LeaderQualityTab.tsx` (P10), empat tombol periode ber-`px-4` lebih lebar dari 288 px.

## Perubahan

- File/path: `apps/web/src/components/layout/Header.tsx` (bagian kiri `min-w-0`, label `truncate`, logo dan tombol kanan `shrink-0`); `apps/web/src/features/leader/LeaderQualityTab.tsx` (`px-2 sm:px-4`, jarak antar tombol `gap-0.5`); Quick Card ini.
- Bukan scope: baris tab Leader Hub yang memang bergulir horizontal di ponsel; tata letak ≥ 640 px tidak berubah.

## Acceptance Criteria → bukti

| AC                                                                                                                                                | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| AC-1 Tidak ada geser horizontal di 320 px pada `/work`, `/leader-hub`, `/leader-hub?tab=quality`, `/my-report`, `/members`, `/tasks`, `/settings` | E4                              | Playwright 320×700: `scrollWidth` = 320 di ketujuh halaman, tidak ada elemen di luar wadah gulir yang melewati tepi |
| AC-2 Tidak ada regresi                                                                                                                            | E2, E4                          | suite web; E2E `leader-hub.spec.ts` desktop + ponsel                                                                |

## Approval Window

- Task / baseline: HEADER-320-OVERFLOW @ `main` `e4dbaa4`
- Path yang diizinkan: daftar pada bagian Perubahan
- Urutan aksi: edit → test → commit → patch ke worktree Owner → Owner push → PR → merge (Tier 1, tanpa migrasi)
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah navigasi atau komponen lain

**Disetujui:** reyand (Owner), 2026-12-07, chat "bisa kita kerjakan langsung semuanya" atas daftar kerja yang memuat "header melebar 2 px di layar 320 px".

## Hasil

- Playwright 320×700 sebelum: 322 / 320 / 337 / 321 / 320 / 320 / 320; sesudah: 320 di ketujuh halaman.
- Hasil suite dan PR: lihat laporan [LEADER_PIPELINE_HUB_CLOSEOUT_2026-12-07](../../reports/LEADER_PIPELINE_HUB_CLOSEOUT_2026-12-07.md).
- Gap: label bagian di header terpotong ("Lea…") di 320 px; judul halaman tetap utuh di bawahnya.
