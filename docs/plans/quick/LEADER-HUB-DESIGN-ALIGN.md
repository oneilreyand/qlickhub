# QUICK — LEADER-HUB-DESIGN-ALIGN Tabel pipeline, header Leader Hub, dan header laporan mengikuti desain

**Status:** Selesai
**WRA:** 3/16 — lapisan 1 (web saja), coupling 1 (komponen slice `LeaderHubHeader` dipakai halaman), validasi 1 (component test + E2E browser). Parameter `week` di contract/API dicatat terpisah sebagai lanjutan AC-2.2 di [LEADER-PIPELINE-HUB PHASE-02](../../features/LEADER-PIPELINE-HUB/phases/PHASE-02.md#6-lanjutan-ac-22-filter-periode-2026-11-30).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: perbandingan aplikasi `main` @ `5c0b4cf` dengan desain `docs/plans/work-visibility/design/` 01–06 (Playwright, 1440 px dan iPhone 13, tema terang/gelap) menemukan selisih U1–U3:
  - **U1** — tabel Pipeline SDLC: kolom Feature 796 px, kolom Kenapa 138 px, baris 305 px; di 1440 px kolom setelah Task harus digulir, di ponsel hanya kolom Feature yang terlihat.
  - **U2** — header Ikhtisar berjudul "Executive Leader Hub" dengan badge dan paragraf; filter periode "Minggu ini" (AC-2.2 "Filter Workspace dan periode") tidak ada.
  - **U3** — di 1440 px tombol header Laporan Saya dan Tim & Akses turun ke baris kedua.
- Penyebab (terbukti):
  - U1: nama Feature `whitespace-nowrap` tanpa batas lebar di `SdlcPipelineTable.tsx`.
  - U2: komponen desain `LeaderHubHeader` (judul, filter workspace dan periode, tab) hanya dipakai di galeri. Filter periode sengaja tidak dibuat di P2 (deviasi tercatat); Owner kini memintanya, dan bagian contract/API-nya dicatat di PHASE-02 §6.
  - U3: grup aksi header `flex-wrap` ikut menyusut karena teks deskripsi mengambil lebar.

## Perubahan

- File/path (web): `pages/LeaderHubPage.tsx` memakai `LeaderHubHeader` (dropdown workspace, dropdown periode hanya di Ikhtisar, tab pills); `organisms/leaderHub/LeaderHubHeader.tsx` (`realtime`, `memberCount`, dan periode jadi opsional); `SdlcPipelineTable.tsx`; `organisms/myWorkReport/MyWorkReportHeader.tsx`; `pages/MemberAccessPage.tsx`; `pages/__tests__/LeaderHubPage.test.tsx`; Quick Card ini.
- Bukan scope: contract/API `week` dan label minggu (PHASE-02 §6); tab Hambatan dan isi baru Beban kerja/Alur & Kualitas/Laporan tim (P8–P12, menunggu G2); U4 (jumlah area beban tim) dan U5 (form Undang anggota) yang perlu keputusan desain; U6 tab Akses sementara; periode bulanan; memindahkan indikator "Langsung" ke header.

## Acceptance Criteria → bukti

| AC                                                                                                                           | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 Tabel pipeline muat di 1440 px tanpa gulir; kolom Kenapa terlihat; di ponsel Feature dan Kesehatan terlihat tanpa gulir | E4                              | Playwright: `scrollWidth` 1054 = `clientWidth` 1054; baris 81–145 px; ponsel Feature 33–209, Kesehatan 209–321 dalam wadah 357 px |
| AC-2 Header Ikhtisar = desain: "Leader Hub", dropdown workspace, dropdown periode hanya di tab Ikhtisar, tab pills           | E2, E4                          | `LeaderHubPage.test.tsx`; screenshot 1440 px                                                                                      |
| AC-3 Tombol header Laporan Saya dan Tim & Akses satu baris di 1440 px                                                        | E4                              | Playwright: semua kontrol header di `top` 136 px                                                                                  |
| AC-4 Tidak ada regresi                                                                                                       | E2, E3, E4                      | suite web, contracts, API leader, E2E `browser-coverage-folders-reports`                                                          |

## Approval Window

- Task / baseline: LEADER-HUB-DESIGN-ALIGN @ `main` `5c0b4cf` (PR #154)
- Path yang diizinkan: daftar pada bagian Perubahan (web saja)
- Urutan aksi: edit → test → commit → patch ke worktree Owner → Owner push → PR → merge (Tier 1; tidak menyentuh `quality/tier2-paths.txt`, tanpa migrasi)
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah kontrak, otorisasi, atau data

**Disetujui:** reyand (Owner), 2026-11-30, chat "ok jalankan" atas T3 dan U1–U3 di dokumen Keputusan Owner — Sisa Kerjaan Laporan qlickHub.

## Hasil

- `npx vitest run` (apps/web) — 0 — 937/0/0 (156 file).
- `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `npm --prefix apps/web run test:e2e -- browser-coverage-folders-reports.spec.ts` (PostgreSQL disposable) — 0 — 12/0/0 desktop + mobile.
- `tsc --noEmit` web dan API — 0; `vite build` — 0; ESLint — 0 error (16 warning lama di file yang tidak disentuh).
- PR dan tier: Tier 1, tanpa migrasi; satu PR bersama PHASE-02 §6.
- Gap: baris pipeline dengan alasan panjang masih setinggi ±145 px karena teks alasan dari backend panjang (menyebut judul Subtask lengkap); indikator "Langsung" tetap di atas kartu Ikhtisar, belum digabung ke baris header seperti desain.
