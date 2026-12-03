# LEADER-PIPELINE-HUB — Tahap 4: Build Phase 10 — Tab Alur & Kualitas

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-10.1, AC-10.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-001, AUTH-011, DATA-005, UI-001, UI-003

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P10-BE-1, P10-FE-1, P10-QA-1                                                                                                                                                                                                                                                |
| Branch / baseline commit         | `feat/leader-p10-flow-quality` di atas `feat/leader-p12-feature-detail` (P9 dan P12 belum di main saat phase ini dibuat)                                                                                                                                                    |
| File/path yang diizinkan         | contracts `leaderPipeline.ts`; API `modules/leader/` (`qualityBoard.ts`, `leaderPipelineRoutes.ts`, test); Web `organisms/leaderHub/` (`LeaderQualityBoardView.tsx`, `labels.ts`, test), `features/leader/LeaderQualityTab.tsx` + test, `leaderService.ts`; dokumen Feature |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke worktree Owner → Owner push → PR (setelah PR P9 dan P12) → merge                                                                                                                                                                            |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL, test leader API, Vitest penuh, typecheck, tangkapan layar desktop/ponsel/gelap                                                                                                                                                                      |
| Risiko & recovery                | hanya baca; tanpa migrasi. Revert PR                                                                                                                                                                                                                                        |
| Masa berlaku                     | sampai PR phase ini dibuat                                                                                                                                                                                                                                                  |
| Disetujui                        | reyand (Owner), 2026-12-01 — K1 (G2/G3 P8–P12, urutan P8 → P9 → P12 → P10 → P11), lalu "lanjutkan"                                                                                                                                                                          |

## 2. Log perubahan

| Task     | File berubah                                                                                               | Ringkasan                                                                                                                                                                                                                                                                                                                                           | Commit       |
| -------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P10-BE-1 | `leaderPipeline.ts` (contracts), `qualityBoard.ts`, `leaderPipelineRoutes.ts`                              | `GET /v1/leader/quality-board`: bug staging/production, defect escape, reopen, lulus sekali uji (Subtask tanpa revisi, hanya yang punya riwayat status), bug per minggu (minggu kosong ikut, maks. 13), tabel per Feature dengan tahap dari Ikhtisar atau tanggal rilis. Periode sama dengan `/leader/flow`                                         | PR phase ini |
| P10-FE-1 | `LeaderQualityBoardView.tsx`, `labels.ts`, `LeaderQualityTab.tsx`, `leaderService.ts`                      | Tab sesuai desain 08: tombol periode Minggu/Bulan/Kuartal/Semua untuk alur dan kualitas, Metrik alur (P6), 5 kartu Kualitas, grafik Bug per minggu, tabel Per Feature. Tabel per developer dan pemanggilan `/leader/quality` dihapus dari tab ini (tidak ada peringkat individu). Klik Feature aktif membuka Detail Feature (P12), lainnya Task Hub | PR phase ini |
| P10-QA-1 | `leaderQualityBoardApiIntegration.test.ts`, `LeaderQualityBoardView.test.tsx`, `LeaderQualityTab.test.tsx` | Angka dihitung tangan (6 bug: defect escape 33,3%, reopen 1/4, lulus sekali uji 1/2 + 1 tanpa riwayat), bug 40 hari hanya di Semua, Workspace tak dipimpin tidak bocor, 403/401/400; kartu, grafik, tabel, periode, navigasi, state                                                                                                                 | PR phase ini |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                                     | Environment                                   | Exit code | Pass / fail / skip | AC            |
| ---------------------------------------------------------------------------- | --------------------------------------------- | --------- | ------------------ | ------------- |
| `node --test dist/modules/leader/__tests__/*.test.js`                        | PostgreSQL 16 lokal                           | 0         | lihat §5           | AC-10.1, 10.2 |
| `npx vitest run` (apps/web)                                                  | jsdom                                         | 0         | lihat §5           | AC-10.1, 10.2 |
| Playwright `/leader-hub?tab=quality` 1440/1680 px terang/gelap dan iPhone 13 | runtime lokal, `db:seed:full` + 25 bug contoh | 0         | lihat §5           | AC-10.1, 10.2 |

## 4. Deviasi dari rencana

| Deviasi                                                                                               | Alasan                                                                                                    | Masih dalam scope? | Persetujuan baru? |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------ | ----------------- |
| "Lulus sekali uji" = Subtask selesai tanpa pernah "Perlu revisi" (bukan 100% − reopen bug seperti P6) | Desain 08 menulis "subtask tanpa revisi"; angka lama hanya turunan dari reopen bug                        | Ya                 | Tidak             |
| Reopen dibagi bug yang pernah diperbaiki, bukan bug berstatus resolved/verified saat ini              | Bug yang dibuka ulang tidak lagi berstatus resolved; pembagi lama bisa membuat angka di atas 100%         | Ya                 | Tidak             |
| Kolom Tahap memakai nama tahap Ikhtisar ("Rilis", "QA"), bukan "Siap rilis"/"Uji QA" seperti gambar   | Satu nama tahap di seluruh Leader Hub                                                                     | Ya                 | Tidak             |
| Grafik "Semua" menampilkan maks. 13 minggu terakhir                                                   | Grafik tetap terbaca; kartu dan tabel tetap menghitung semua bug                                          | Ya                 | Tidak             |
| Retest `reopened` dihitung lewat SQL tetapi tidak di-seed di test integration                         | Membuat retest butuh rantai test run, hasil uji dan resolusi; status `reopened` (jalur yang sama) di-test | Ya                 | Tidak             |
| `GET /v1/leader/quality` (per developer) masih ada di API                                             | Masih dipakai isi Laporan tim; ditinjau di P11                                                            | Ya                 | Tidak             |

## 5. Hasil

- `node --test dist/modules/leader/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 43/0/0, termasuk 4 test P10 baru.
- `npx vitest run` (apps/web) — 0 — 959/0/0 (162 file); `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `tsc --noEmit` web dan API — 0; ESLint file yang disentuh — 0 masalah; `vite build` — 0.
- Playwright lokal (Bulan): 17 staging, 3 production, defect escape 15% (3/20), reopen 40% (4/10) — sama dengan query langsung ke DB; 5 Feature dengan tahap dari Ikhtisar. Tabel 622/622 px di 1440, 862/862 di 1680; iPhone 13 tanpa overflow (390/390), kartu 2 kolom, tabel bergulir di dalam kartu.
- PR: Tier 1 (tanpa migrasi).
