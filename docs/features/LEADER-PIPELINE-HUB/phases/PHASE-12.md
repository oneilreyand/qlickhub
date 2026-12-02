# LEADER-PIPELINE-HUB — Tahap 4: Build Phase 12 — Detail Feature

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-12.1
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-001, AUTH-011, UI-001, UI-003

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task ID                          | P12-BE-1, P12-FE-1, P12-QA-1                                                                                                                                                                                                                                                                                                                           |
| Branch / baseline commit         | `feat/leader-p12-feature-detail` di atas `feat/leader-p9-blockers` (P9 belum di main saat phase ini dibuat)                                                                                                                                                                                                                                            |
| File/path yang diizinkan         | contracts `leaderPipeline.ts`; API `modules/leader/` (`featureDetail.ts`, `leaderPipelineRoutes.ts`, `leaderPipelineRules.ts`, test); Web `organisms/leaderHub/` (`LeaderFeatureDetailView.tsx` + test), `pages/LeaderFeatureDetailPage.tsx` + test, `app/App.tsx`, `features/leader/LeaderSummaryTab.tsx` + test, `leaderService.ts`; dokumen Feature |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke worktree Owner → Owner push → PR (setelah PR P9) → merge                                                                                                                                                                                                                                                               |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL, test leader API, Vitest penuh, typecheck, tangkapan layar desktop/ponsel/gelap                                                                                                                                                                                                                                                 |
| Risiko & recovery                | hanya baca, kecuali Ping PIC yang memakai endpoint P4 yang sudah ada; tanpa migrasi. Revert PR                                                                                                                                                                                                                                                         |
| Masa berlaku                     | sampai PR phase ini dibuat                                                                                                                                                                                                                                                                                                                             |
| Disetujui                        | reyand (Owner), 2026-12-01 — K1 (G2/G3 P8–P12, urutan P8 → P9 → P12), lalu "ok lanjutkan"                                                                                                                                                                                                                                                              |

## 2. Log perubahan

| Task     | File berubah                                                                                                                                     | Ringkasan                                                                                                                                                                                                                                                                                   | Commit       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P12-BE-1 | `leaderPipeline.ts` (contracts), `featureDetail.ts`, `leaderPipelineRoutes.ts`, `leaderPipelineRules.ts`                                         | `GET /v1/leader/features/:featureId`: kesehatan, 9 tahap, alasan dan hambatan diambil dari baris Ikhtisar (selalu sama); Subtask dengan area, assignee, effort, jadwal, status dan keterangan; 404 tanpa judul untuk Workspace tak dipimpin. Kalimat "N hari di tahap X" memakai nama tahap | PR phase ini |
| P12-FE-1 | `LeaderFeatureDetailView.tsx`, `LeaderFeatureDetailPage.tsx`, `App.tsx`, `LeaderSummaryTab.tsx`, `leaderService.ts`                              | Halaman `/leader-hub/features/:id` sesuai desain 10: breadcrumb, judul + status, Buka di Task Hub, 9 tahap (grid 3×3 di ponsel), "Kenapa terhambat" bernomor (merah = hambatan/tertahan, kuning = risiko), Tindakan, tabel Subtask. Klik nama Feature di Ikhtisar kini membuka halaman ini  | PR phase ini |
| P12-QA-1 | `leaderFeatureDetailApiIntegration.test.ts`, `LeaderFeatureDetailView.test.tsx`, `LeaderFeatureDetailPage.test.tsx`, `LeaderSummaryTab.test.tsx` | Detail = baris Ikhtisar, keterangan 4 Subtask, 404/403/401; tampilan, cooldown Ping, Kenapa aman, state loading/denied/404/error; Ping lewat endpoint P4, Ganti assignee/Ubah jadwal membuka halaman kerja                                                                                  | PR phase ini |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                                        | Environment                                 | Exit code | Pass / fail / skip | AC      |
| ------------------------------------------------------------------------------- | ------------------------------------------- | --------- | ------------------ | ------- |
| `node --test dist/modules/leader/__tests__/*.test.js`                           | PostgreSQL 16 lokal                         | 0         | lihat §5           | AC-12.1 |
| `npx vitest run` (apps/web)                                                     | jsdom                                       | 0         | lihat §5           | AC-12.1 |
| Playwright Ikhtisar → klik Feature → detail, 1440 px terang/gelap dan iPhone 13 | runtime lokal, `db:seed:full` + data contoh | 0         | lihat §5           | AC-12.1 |

## 4. Deviasi dari rencana

| Deviasi                                                                                                        | Alasan                                                                                                                              | Masih dalam scope? | Persetujuan baru? |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------- |
| Hanya tahap yang sedang berjalan/tertahan yang punya tanggal ("sejak … · N hari"); tahap selesai tanpa tanggal | Qlick Hub tidak menyimpan tanggal masuk setiap tahap; tanggal tidak dikarang (desain 10 menampilkan tanggal di semua tahap selesai) | Ya                 | Tidak             |
| Ubah jadwal dan Ganti assignee membuka halaman kerja yang sudah ada, bukan form di halaman ini                 | AC meminta endpoint yang sudah ada; form jadwal/assignee ada di Task Hub dan sudah mencatat aktivitas                               | Ya                 | Tidak             |
| Ganti assignee membuka Subtask pertama yang disebut di alasan; bila tidak ada, Feature-nya                     | Desain tidak menentukan Subtask mana                                                                                                | Ya                 | Tidak             |
| Satu tombol Ping per PIC (hambatan terlama milik PIC itu)                                                      | Sama dengan desain ("Ping Dimas"); hindari tombol ganda untuk orang yang sama                                                       | Ya                 | Tidak             |
| Kalimat alasan tahap tertahan memakai nama tahap ("QA") bukan kode ("qa")                                      | Kode mentah terlihat di Ikhtisar dan detail                                                                                         | Ya                 | Tidak             |

## 5. Hasil

- `node --test dist/modules/leader/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 39/0/0, termasuk 2 test P12 baru.
- `npx vitest run` (apps/web) — 0 — 953/0/0 (161 file); `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `tsc --noEmit` web dan API — 0; ESLint file yang disentuh — 0 masalah; `vite build` — 0.
- Playwright lokal: klik nama Feature di Ikhtisar membuka `/leader-hub/features/:id`; tahap QA tertahan 108 hari tampil "16 Agu · 108 hari", 2 alasan bernomor sama dengan Ikhtisar, tabel Subtask semua kolom terlihat di 1440 px; iPhone 13 tanpa overflow (390/390), 9 tahap dalam grid 3×3, tabel bergulir di dalam kartu.
- PR: Tier 1 (tanpa migrasi).
