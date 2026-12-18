# E2E-BROWSER-COVERAGE — Tahap 5: Test & Review

**Status:** Berjalan
**Gerbang:** G5 — suite penuh belum hijau dan verifier independen belum menerima bukti
**Applicable Policy IDs:** AI-004, AI-009, AI-010, TEST-001, UI-003

## 1. Matriks AC → bukti

| AC  | Butuh | Tercapai 2026-11-19                                                                                                    | Status                                                       |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| AC1 | E1/E2 | 111 ID di [coverage.md](coverage.md); discovery 62 instans, 8 test baru pada 2 proyek                                  | Accepted with gaps: 64 ID belum punya browser assertion      |
| AC2 | E3    | Runner PostgreSQL disposable menjalankan 81 migrasi; 16/16 instans baru lulus; write/readback dan 403 Developer teruji | Terbukti untuk slice baru, belum untuk 64 gap                |
| AC3 | E4    | Desktop/mobile lulus untuk spec baru; screenshot 390/768/1440 dibuat pada auth dan Reports                             | Terbukti untuk slice baru; state/keyboard tambahan masih gap |
| AC4 | E2/E4 | Log primer Agy, trace/screenshot/video pada failure, triase QA summary dari trace                                      | Ada; artefak run lama dapat tertimpa run berikutnya          |

## 2. Outcome pemeriksaan

| Perintah / observasi                                                                                       | Environment                          | Exit | Hasil dan batas                                                                     |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------ | ---: | ----------------------------------------------------------------------------------- |
| npm --prefix apps/web run test:e2e via agy                                                                 | PostgreSQL test disposable, Chromium |    1 | 51 lulus, 10 gagal, 1 skip dari 62 pada run penuh terbaru; 16/16 instans baru lulus |
| npm --prefix apps/web run test:e2e -- e2e-sdlc-flow.spec.ts feature-planning.spec.ts, sebelum assertion QA | PostgreSQL test disposable           |    1 | 5 lulus, 2 gagal, 1 skip; flow QA dan UI planning bermasalah                        |
| npm --prefix apps/web run test:e2e -- e2e-sdlc-flow.spec.ts feature-planning.spec.ts, sesudah assertion QA | PostgreSQL test disposable           |    0 | 7 lulus, 0 gagal, 1 skip; flow SDLC dan planning lulus                              |
| npm --prefix apps/web run test:e2e -- qa-page-work.spec.ts                                                 | PostgreSQL test disposable           |    0 | 12 lulus, 0 gagal, 0 skip; CSV commit desktop/mobile lulus                          |
| npx playwright test --config=e2e/playwright.config.ts --list                                               | apps/web, Node 24.15.0               |    0 | 62 terdaftar di 8 file; discovery saja                                              |
| npm --prefix apps/web run typecheck                                                                        | lokal                                |    0 | 0 error                                                                             |
| npm run docs:check                                                                                         | lokal                                |    0 | 12/12 governance unit lulus                                                         |
| npm run docs:completeness                                                                                  | lokal                                |    0 | 79 baseline gap, 0 gap baru, 4 baseline telah terselesaikan                         |
| npm run sdlc:check                                                                                         | lokal                                |    0 | skipped tanpa base commit; CI tetap perlu mengecek gate                             |

Semua perintah, warning, klasifikasi kegagalan, dan path log primer ada di [laporan](../../reports/E2E_BROWSER_COVERAGE_2026-11-19.md). PostgreSQL dari sandbox memberi EPERM; eksekusi yang berhasil memakai izin lokal dan database disposable. Warning runtime: NO_COLOR/FORCE_COLOR dan deprecation pg client.query() paralel.

## 3. Bukti UI dan temuan

Spec auth serta Reports menyimpan screenshot pada lebar 390, 768, 1440 dalam direktori output Playwright. Run penuh awal Agy gagal pada spec lama desktop: tombol Gagal tidak ditemukan dalam 5 detik pada flow SDLC; Draf PRD tidak muncul sebelum timeout pada planning. Run penuh terbaru gagal pada 10 instans spec lama desktop, mulai dari commit impor CSV yang belum merespons sebelum timeout; seluruh kasus baru dan seluruh kasus mobile yang dijalankan lulus. Rerun terfokus sebelum sinkronisasi QA menunjukkan mode penolakan QA aktif walau tombol Catat Persetujuan QA enabled. Test kini menunggu indikator Persetujuan QA siap dicatat; seluruh flow SDLC dan kasus planning lulus pada rerun berikutnya. Rerun file QA lulus 12/12. Belum ada akar bug produk yang terkonfirmasi; repro role/jadwal masih berlangsung.

## 4. Quality review (AI-010)

| Dimensi                   | Metode                           | Temuan/status                                                                                   |
| ------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Reuse/DRY                 | Inspeksi runner, seed, spec lama | Reuse Playwright dan seedFeaturePlanning; login helper lokal mirip spec lama, kandidat refactor |
| Duplikasi/tumpang tindih  | Bandingkan judul/assertion spec  | Auth/folder/Reports belum ada di suite awal; Task Hub melengkapi tahap                          |
| Kode usang/tidak terpakai | Inspeksi spec dan discovery      | Tidak ditemukan pada file baru; semua test terdaftar                                            |
| Boundary                  | Inspeksi diff                    | Test/docs saja, tidak ada perubahan produk/RBAC/schema                                          |
| Tes                       | Agy run, focused repro, trace    | Semua spec baru lulus; suite penuh masih gagal; 64 gap terbuka                                  |
| Dokumentasi               | docs:check/completeness          | Lulus, katalog ditambah atas persetujuan Owner                                                  |

## 5. Hasil verifier

Codex telah memeriksa log dan trace primer. Verifier independen terpisah belum memberi Accepted/Accepted with gaps/Rejected/Blocked. G5 tetap Berjalan dan TODO tetap In progress.

## Run ulang 2026-12-07 (triase T1)

| Perintah                                                                                                                                                                              | Environment                                            | Exit code | Hasil                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------- | ----------------------------------------------- |
| `npm --prefix apps/web run test:e2e` (`main` @ `e4dbaa4`)                                                                                                                             | PostgreSQL 16 disposable, Chromium desktop + iPhone 13 | 0         | 65 lulus, 0 gagal, 1 skip disengaja; 12,8 menit |
| `npm --prefix apps/web run test:e2e -- qa-page-work.spec.ts qa-role-isolation.spec.ts subtask-feature-schedule.spec.ts leader-hub.spec.ts --project=desktop-chromium --repeat-each=3` | sama                                                   | 0         | 54/54 lulus; 6,0 menit                          |

Kesepuluh instans yang gagal pada run Agy 2026-11-19 lulus di kedua run. Tidak ada ekspektasi yang diubah.

## Batch 1 (`C08`, `C09`, `C10`, `D02` — 2026-12-18)

| Perintah | Environment | Exit code | Hasil |
| --- | --- | ---: | --- |
| `npm --prefix apps/web run typecheck` | lokal | 0 | 0 error (`browser-coverage-taskhub-brief.spec.ts`) |
| `npx --prefix apps/web playwright test --config=apps/web/e2e/playwright.config.ts --list browser-coverage-taskhub-brief.spec.ts` | lokal | 0 | 4 instans ditemukan (`desktop-chromium` + `mobile-chromium`) |
| GitHub Actions CI `verify` & Playwright `e2e` | PostgreSQL 16 disposable, CI | 1 / 0 | PR #239 (`50209532929`) `verify` lulus; `e2e` gagal 4 instans baru karena regex URL `unfiledOnly=true` dan `exact: true` locator input scope → diperbaiki pada branch `fix/e2e-taskhub-brief-selectors` |
