# LEADER-PIPELINE-HUB — Tahap 4: Build Phase 08 — Tab Beban kerja

**Status:** Di main (#157)
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-8.1, AC-8.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-001, AUTH-011, DATA-005, UI-001, UI-003

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P8-BE-1, P8-FE-1, P8-QA-1                                                                                                                                                                                                                                                                                                                                       |
| Branch / baseline commit         | `feat/leader-p8-workload` dari `docs/owner-decisions-2026-12-01` (di atas `origin/main` @ `b01f131`)                                                                                                                                                                                                                                                            |
| File/path yang diizinkan         | contracts `leaderPipeline.ts`; API `modules/leader/` (`teamLoad.ts`, `workload.ts`, `leaderPipelineRoutes.ts`, test); Web `organisms/leaderHub/` (`LeaderWorkloadView.tsx`, `labels.ts`, `index.ts`, test), `features/leader/` (`LeaderWorkloadTab.tsx` + test, hapus `LeaderTimelineTab.tsx`), `leaderService.ts`, `LeaderHubPage.tsx` + test; dokumen Feature |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke worktree Owner → Owner push → PR (setelah PR keputusan Owner 2026-12-01 merge) → merge                                                                                                                                                                                                                                          |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL, test leader API, Vitest penuh, typecheck, tangkapan layar desktop/ponsel/gelap                                                                                                                                                                                                                                                          |
| Risiko & recovery                | hanya baca; tanpa migrasi. Tab Beban kerja lama (hitungan subtask + konflik jadwal) diganti; endpoint lama `GET /v1/leader/timeline` tetap ada. Revert PR                                                                                                                                                                                                       |
| Masa berlaku                     | sampai PR phase ini dibuat                                                                                                                                                                                                                                                                                                                                      |
| Disetujui                        | reyand (Owner), 2026-12-01 — K1 "K1+K2 Leader Hub" (G2/G3 P8–P12, mulai P8), lalu "ok kerjakan"                                                                                                                                                                                                                                                                 |

## 2. Log perubahan

| Task    | File berubah                                                                                                                  | Ringkasan                                                                                                                                                                                                                                                                           | Commit       |
| ------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P8-BE-1 | `leaderPipeline.ts` (contracts), `teamLoad.ts`, `workload.ts`, `leaderPipelineRoutes.ts`                                      | `GET /v1/leader/workload?weeks=4\|8&workspaceIds=`: per anggota persen per minggu (mesin ADR-044 yang sama dengan Ikhtisar), `onLeave` bila semua hari kerja cuti, jumlah Subtask tanpa effort, daftar Subtask (hanya Workspace yang dipimpin) dan jumlah kerjaan di Workspace lain | PR phase ini |
| P8-FE-1 | `LeaderWorkloadView.tsx`, `labels.ts`, `LeaderWorkloadTab.tsx`, `leaderService.ts`, `LeaderHubPage.tsx`                       | Tab Beban kerja sesuai desain 06: kartu area, tabel anggota × minggu, "Cuti", tanda * untuk Subtask tanpa effort, filter spesialisasi dan 4/8 minggu, legenda Ringan/Seimbang/Melebihi, modal "Lihat kerjaan"; tab lama dihapus                                                     | PR phase ini |
| P8-QA-1 | `leaderWorkloadApiIntegration.test.ts`, `LeaderWorkloadView.test.tsx`, `LeaderWorkloadTab.test.tsx`, `LeaderHubPage.test.tsx` | Angka dihitung tangan (80/50/0/0, 20% + 1 tanpa effort, cuti minggu ke-2), redaksi judul, 8 minggu, 400/403/401; level, filter, modal, state                                                                                                                                        | PR phase ini |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                                 | Environment                   | Exit code | Pass / fail / skip | AC          |
| ------------------------------------------------------------------------ | ----------------------------- | --------- | ------------------ | ----------- |
| `node --test dist/modules/leader/__tests__/*.test.js`                    | PostgreSQL 16 lokal           | 0         | lihat §5           | AC-8.1, 8.2 |
| `npx vitest run` (apps/web)                                              | jsdom                         | 0         | lihat §5           | AC-8.1, 8.2 |
| Playwright `/leader-hub?tab=timeline` 1440 px terang/gelap dan iPhone 13 | runtime lokal, `db:seed:full` | 0         | lihat §5           | AC-8.1, 8.2 |

## 4. Deviasi dari rencana

| Deviasi                                                                                                   | Alasan                                                                                                 | Masih dalam scope? | Persetujuan baru? |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------ | ----------------- |
| "Lihat kerjaan" membuka modal daftar Subtask, bukan halaman lain                                          | Task Hub belum punya filter assignee; daftar dikirim bersama data beban dan mengikuti redaksi AUTH-011 | Ya                 | Tidak             |
| Kolom minggu dimulai dari minggu berjalan ke depan; filter "Minggu ini" di header tidak tampil di tab ini | Tab ini membandingkan beberapa minggu ke depan; pilihan 4/8 minggu ada di kartu tabel                  | Ya                 | Tidak             |
| Kartu area menampilkan Fullstack bila ada (desain hanya 4 area)                                           | Keputusan Owner U4 2026-12-01                                                                          | Ya                 | Ya (U4)           |

## 5. Hasil

- `node --test dist/modules/leader/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 35/0/0, termasuk 2 test P8 baru.
- `npx vitest run` (apps/web) — 0 — 936/0/0 (157 file); `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `tsc --noEmit` web dan API — 0; ESLint file yang disentuh — 0 masalah; `vite build` — 0.
- Playwright lokal (`db:seed:full`, beberapa Subtask digeser ke minggu ini): `GET /v1/leader/workload` 200, `weeks=8` → 8 minggu; tabel 1054/1054 px di 1440; iPhone 13 tanpa overflow (390/390) setelah label `sr-only` dikurung `relative`.
- Koreksi 2026-12-01: "modal Onboarding keluar layar di iPhone 13" ternyata efek label `sr-only` yang sama (halaman melebar ke 630 px). Setelah perbaikan, tombol "Lewati untuk Sekarang" terjangkau dan bisa diklik di iPhone 13, iPhone SE, dan Pixel 5 pada lima halaman; tidak ada perubahan Onboarding.
- PR: Tier 1 (tanpa migrasi), setelah PR keputusan Owner 2026-12-01.
