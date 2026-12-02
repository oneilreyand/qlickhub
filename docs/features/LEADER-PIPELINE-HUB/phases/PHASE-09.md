# LEADER-PIPELINE-HUB — Tahap 4: Build Phase 09 — Tab Hambatan

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-9.1, AC-9.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-001, AUTH-011, UI-001, UI-003

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P9-BE-1, P9-FE-1, P9-QA-1                                                                                                                                                                                                                                                                                                                                                                      |
| Branch / baseline commit         | `feat/leader-p9-blockers` dari `origin/main` @ `348db9b` (PR #157)                                                                                                                                                                                                                                                                                                                             |
| File/path yang diizinkan         | contracts `leaderPipeline.ts`; API `modules/leader/` (`blockerBoard.ts`, `leaderPipelineRoutes.ts`, test); Web `organisms/leaderHub/` (`LeaderBlockersView.tsx`, `OpenBlockersPanel.tsx`, `labels.ts`, `index.ts`, test), `features/leader/` (`LeaderBlockersTab.tsx` + test, `index.ts`), `leaderService.ts`, `LeaderHubPage.tsx` + test; dokumen Feature (termasuk koreksi catatan PHASE-08) |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke worktree Owner → Owner push → PR → merge                                                                                                                                                                                                                                                                                                                       |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL, test leader API, Vitest penuh, typecheck, tangkapan layar desktop/ponsel/gelap                                                                                                                                                                                                                                                                                         |
| Risiko & recovery                | hanya baca, kecuali Ping PIC yang memakai endpoint P4 yang sudah ada; tanpa migrasi. Revert PR                                                                                                                                                                                                                                                                                                 |
| Masa berlaku                     | sampai PR phase ini dibuat                                                                                                                                                                                                                                                                                                                                                                     |
| Disetujui                        | reyand (Owner), 2026-12-01 — K1 (G2/G3 P8–P12, urutan P8 → P9), lalu "ok jalankan"                                                                                                                                                                                                                                                                                                             |

## 2. Log perubahan

| Task    | File berubah                                                                                                                      | Ringkasan                                                                                                                                                                                                                                                             | Commit       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P9-BE-1 | `leaderPipeline.ts` (contracts), `blockerBoard.ts`, `leaderPipelineRoutes.ts`                                                     | `GET /v1/leader/blockers`: daftar terbuka diambil dari ringkasan Ikhtisar (jumlah selalu sama, cooldown Ping sama) plus judul Feature dan tanda > 72 jam; rata-rata umur terbuka, jumlah dan rata-rata waktu selesai 30 hari, pola 30 hari per kategori (tanpa orang) | PR phase ini |
| P9-FE-1 | `LeaderBlockersView.tsx`, `labels.ts`, `OpenBlockersPanel.tsx`, `LeaderBlockersTab.tsx`, `leaderService.ts`, `LeaderHubPage.tsx`  | Tab Hambatan sesuai desain 07: 4 kartu, tabel dengan filter kategori dan urutan Terlama/Terbaru, Ping PIC (cooldown) dan Buka, panel Pola 30 hari. Warna umur dan cooldown Ping dipakai bersama dengan Ikhtisar                                                       | PR phase ini |
| P9-QA-1 | `leaderBlockerBoardApiIntegration.test.ts`, `LeaderBlockersView.test.tsx`, `LeaderBlockersTab.test.tsx`, `LeaderHubPage.test.tsx` | Angka dihitung tangan (umur 2,5 hari, selesai 1,5 hari, hambatan 40 hari di luar jendela, Workspace tak dipimpin tidak bocor), 403/401/400; filter, urutan, cooldown, Buka, state                                                                                     | PR phase ini |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                                      | Environment                                       | Exit code | Pass / fail / skip | AC          |
| ----------------------------------------------------------------------------- | ------------------------------------------------- | --------- | ------------------ | ----------- |
| `node --test dist/modules/leader/__tests__/*.test.js`                         | PostgreSQL 16 lokal                               | 0         | lihat §5           | AC-9.1, 9.2 |
| `npx vitest run` (apps/web)                                                   | jsdom                                             | 0         | lihat §5           | AC-9.1, 9.2 |
| Playwright `/leader-hub?tab=blockers` 1440/1680 px terang/gelap dan iPhone 13 | runtime lokal, `db:seed:full` + 6 hambatan contoh | 0         | lihat §5           | AC-9.1, 9.2 |

## 4. Deviasi dari rencana

| Deviasi                                                                          | Alasan                                                                                                                 | Masih dalam scope? | Persetujuan baru? |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------- |
| Panel Pola 30 hari pindah ke bawah tabel di bawah 1536 px (desain: di samping)   | Di 1440 px tabel di samping panel terpotong (desain 07 juga memotong tombol Ping); di bawah tabel semua kolom terlihat | Ya                 | Tidak             |
| "Lebih dari 3 hari" = terbuka lebih dari 72 jam, bukan umur hari yang dibulatkan | Sesuai kalimat AC; umur di tabel tetap hari dibulatkan ke bawah                                                        | Ya                 | Tidak             |
| Filter "Minggu ini" di header tidak tampil di tab ini                            | Hambatan menggambarkan kondisi sekarang dan 30 hari terakhir                                                           | Ya                 | Tidak             |

## 5. Hasil

- `node --test dist/modules/leader/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 37/0/0, termasuk 2 test P9 baru.
- `npx vitest run` (apps/web) — 0 — 943/0/0 (159 file); `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `tsc --noEmit` web dan API — 0; ESLint file yang disentuh — 0 masalah; `vite build` — 0.
- Playwright lokal: `GET /v1/leader/blockers` 200 dengan 4 terbuka, 2 lebih dari 3 hari, umur 2,3 hari, 2 selesai rata-rata 1,7 hari, 5 kategori (cocok hitungan tangan dari jam yang di-seed); Ping PIC 200 lalu cooldown tampil; Ikhtisar juga 4 hambatan. Tabel 1054/1054 px di 1440, 922/922 di 1680; iPhone 13 tanpa overflow (390/390), tabel bergulir di dalam kartu.
- PR: Tier 1 (tanpa migrasi).
