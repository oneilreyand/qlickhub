# E2E-BROWSER-COVERAGE — laporan run Antigravity

## Task dan outcome

Delapan test Playwright baru mencakup auth/deep link/reset URL, Workspace, folder bertingkat dan denial Developer, Task Hub, serta filter anggota Reports. Katalog [A–K](../features/E2E-BROWSER-COVERAGE/coverage.md) memetakan 111 ID: 16 ke spec baru, 31 ke spec awal, 64 gap UAT/automasi. Run penuh Antigravity terbaru pada PostgreSQL disposable: **51 lulus, 10 gagal, 1 skip dari 62 instans**. Seluruh **16/16 instans spec baru lulus** pada desktop dan mobile. Belum ada akar bug produk yang terkonfirmasi dari kegagalan spec lama.

## Work assurance

- **SDLC (SDLC-001, SDLC-002):** Feature Standard; G0–G3 disetujui Owner 2026-11-19; G5 tetap Berjalan. [Stage Card](../features/E2E-BROWSER-COVERAGE/README.md).
- **WRA:** 8/16, Ready after split; enam slice. AC1 memiliki E1/E2 dan status Accepted with gaps; AC2 memiliki E3 pada spec baru; AC3 memiliki E4 pada viewport yang diuji; AC4 memiliki log/trace, tetapi kualitas suite penuh belum diterima.
- **Approval Window:** baseline e9fe34c1e3780c618ace8450df0be77e4abdf59e, berakhir 2026-12-03 23:59 WIB; folder spec/support E2E, Feature folder, satu laporan, satu TODO entry. Owner kemudian menyetujui satu baris katalog di docs/features/FEATURE_CATALOG.md. Tidak ada PR/merge/deploy/Production dalam window.
- **Policy IDs:** AI-002, AI-004, AI-009, AI-010, AI-014, SDLC-001, SDLC-002, TEST-001, UI-003.
- **Change Impact Map:** function/browser QA → modul E2E → Feature auth/Workspace/Task Hub/Reports → backend terautentikasi dan PostgreSQL disposable. Tidak ada perubahan kontrak, RBAC, schema, migrasi, atau runtime produk.
- **Decision Snapshot:** memakai runner Playwright existing agar migrasi kanonikal dan cleanup database tetap berlaku; framework baru akan menambah dependency dan memecah bukti. Risiko 64 gap dinyatakan terbuka. Rollback terbatas pada spec/dokumen/TODO yang ditambah dan satu assertion sinkronisasi spec lama.

## AC → bukti

| AC                          | Bukti primer                                                                                                        | Hasil                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| AC1, traceability 111 ID    | coverage.md, discovery 62 instans                                                                                   | 47 ID dipetakan ke spec; 64 gap eksplisit                     |
| AC2, persistensi dan denial | Agy run browser-coverage-folders-reports.spec.ts 10/10 instans; POST folder Developer 403 dan readback tanpa mutasi | Lulus untuk slice yang ditulis; belum semua workflow          |
| AC3, UI lintas ukuran       | Spec auth dan Reports mengambil screenshot pada 390, 768, 1440; desktop/mobile 16/16 lulus                          | Lulus untuk slice yang ditulis; state/keyboard lain masih gap |
| AC4, triase                 | Log Agy, trace/screenshot/video saat gagal, pemeriksaan trace QA summary oleh Codex                                 | Ada; G5 belum Accepted karena suite gagal                     |

## Eksekusi dan lingkungan

Lingkungan: checkout lokal, Node 24.15.0, Chromium Playwright, PostgreSQL lokal **test** yang disposable. Runner membuat database unik, menjalankan **81 file migrasi kanonikal** (20260813000017 sampai 20261109000097), membangun API, menjalankan browser, lalu menutup koneksi dan DROP DATABASE dalam finally. Data fixture dibuat oleh seed test; tidak memakai Production. Pemeriksaan port PostgreSQL dari sandbox awalnya EPERM; run di luar sandbox berhasil. Browser Chromium awalnya belum terpasang dan diinstal di cache lokal, tanpa perubahan dependency repo.

| Perintah                                                                                                             | Exit | Pass/fail/skip dan catatan                                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ---: | ---------------------------------------------------------------------------------------------------------- |
| npm --prefix apps/web run test:e2e via agy (sebelum assertion QA)                                                    |    1 | 59/2/1, 9.8 menit; 16/16 instans baru lulus; 2 gagal pada spec lama desktop                                |
| npm --prefix apps/web run test:e2e via agy (cache browser hilang)                                                    |    1 | 2/60/0, 1.3 menit; 60 gagal pada browserType.launch sebelum UI dibuka; bukan regresi aplikasi              |
| npm --prefix apps/web run test:e2e via agy (setelah Chromium dipasang ulang)                                         |    1 | 51/10/1, 17.8 menit; 16/16 instans baru lulus; 10 gagal pada spec lama desktop setelah timeout impor CSV   |
| npm --prefix apps/web run test:e2e -- e2e-sdlc-flow.spec.ts feature-planning.spec.ts (repro sebelum sinkronisasi QA) |    1 | 5/2/1; feature-planning pertama lulus tetapi tes responsif mobile gagal; flow QA gagal pada modal sign-off |
| npm --prefix apps/web run test:e2e -- e2e-sdlc-flow.spec.ts feature-planning.spec.ts (sesudah sinkronisasi QA)       |    0 | 7/0/1, 4.9 menit; flow SDLC dan seluruh kasus planning yang dijalankan lulus                               |
| npm --prefix apps/web run test:e2e -- qa-page-work.spec.ts                                                           |    0 | 12/0/0, 1.5 menit; commit CSV desktop 6,0 detik, mobile 4,3 detik                                          |
| npx playwright test --config=e2e/playwright.config.ts --list dari apps/web                                           |    0 | 62 ditemukan pada 8 file; discovery saja                                                                   |
| npm --prefix apps/web run typecheck                                                                                  |    0 | 0 error                                                                                                    |
| npm run docs:check                                                                                                   |    0 | 12/12 governance unit lulus; 0 fail/skip                                                                   |
| npm run docs:completeness                                                                                            |    0 | 79 gap baseline, 0 gap baru; 4 baseline sebelumnya terselesaikan                                           |
| npm run sdlc:check                                                                                                   |    0 | skipped, tidak diberi base commit; bukan bukti gate CI                                                     |

Peringatan runtime: NO_COLOR diabaikan karena FORCE_COLOR, serta pg menyatakan client.query() paralel deprecated untuk pg@9.0. Keduanya tidak digolongkan sebagai penyebab kegagalan assertion. Log primer run penuh pertama Agy: /Users/mac/.gemini/antigravity-cli/brain/3ca0b5a3-88e8-4cba-af29-5de289873500/.system_generated/tasks/task-16.log. Log run cache gagal: /Users/mac/.gemini/antigravity-cli/brain/ea3a6474-3b5d-4c5e-a484-7a500de3d085/.system_generated/tasks/task-8.log. Log run penuh terbaru: /Users/mac/.gemini/antigravity-cli/brain/b165ac75-aac3-456e-80b9-db77d50377ea/.system_generated/tasks/task-4.log. Chromium dipasang ulang dengan `npx playwright install chromium` (exit 0), dan executable diverifikasi ada sebelum run berikutnya. Direktori apps/web/e2e/test-results/browser-e2e/ diganti oleh run berikutnya, sehingga path artefak dalam log lama tidak dianggap tetap tersedia.

## Riwayat kegagalan spec lama dan triase

1. e2e-sdlc-flow.spec.ts, desktop, full run: step 3 menunggu tombol Gagal berstatus disabled, tetapi locator tidak ditemukan dalam 5 detik. Repro terfokus berikutnya maju sampai step 7 lalu modal QA Sign-off tetap terbuka. Trace terfokus menunjukkan ringkasan backend berubah dari complete_qa_subtask menjadi record_qa_sign_off dengan blockers kosong, sedangkan tombol UI tetap dapat dibuka lebih awal dalam mode **penolakan saja**. Spec lama hanya menunggu tombol aktif, sehingga bisa memilih rejected dan gagal karena alasan penolakan kosong. Assertion baru menunggu indikator UI Persetujuan QA siap dicatat sebelum menekan tombol. Belum ada bukti bahwa backend mengizinkan persetujuan yang melanggar gate. Rerun setelah perubahan dicatat di bawah.
2. feature-planning.spec.ts, desktop, full run: setelah Lanjut ke PRD, heading Draf PRD tidak muncul sebelum timeout 30 detik; halaman berada pada state loading. Dalam repro terfokus, kasus yang sama lulus di desktop/mobile, tetapi kasus responsif mobile lain menunggu Draf Task dan gagal. Ini menunjukkan timing/loading yang tidak stabil; belum cukup untuk menyebut bug produk. UI/UX loading perlu diukur lagi dengan trace yang tetap tersimpan.
3. Run penuh terbaru, desktop: 10 kegagalan pada `qa-page-work.spec.ts` (D/F/E), `qa-role-isolation.spec.ts` (non-assignee), dan enam varian `subtask-feature-schedule.spec.ts`. Kegagalan pertama adalah timeout 30 detik setelah klik `Impor 2 Baris Valid`: trace menunjukkan preview dan koreksi Requirement HTTP 200, lalu POST commit belum mendapat respons sebelum test berakhir. Kegagalan berikutnya termasuk login dan request API yang timeout. Saat gangguan, Vite root merespons 200 dalam 0,20 detik, API root tanpa DB 200 dalam 0,05 detik, tetapi `/v1/health` yang memeriksa DB timeout setelah 5 detik; health kemudian pulih 200 dalam 0,20 detik. Sampel `pg_stat_activity` menunjukkan 10 koneksi test idle, tanpa query aktif saat pengukuran. Kasus impor yang sama lulus di mobile dalam 8,9 detik, dan semua kasus mobile yang dijalankan lulus. Repro terfokus seluruh file QA lulus 12/12; commit CSV desktop 6,0 detik dan mobile 4,3 detik. Ini bukti gangguan sementara pada jalur API/DB saat run panjang, belum bukti akar penyebab.

**Bug flow produk terkonfirmasi:** 0; gangguan API/DB pada run panjang masih kandidat reliabilitas. **Bug UI/UX produk terkonfirmasi:** 0. **Kandidat temuan UX:** tombol `Catat Persetujuan QA` tetap aktif dan bernama sama saat keputusan yang tersedia hanya `Tolak`; penjelasan ada di atribut `title` dan peringatan modal. Nama CTA dapat membingungkan, terutama pada layar sentuh yang tidak menampilkan tooltip hover. Ini perlu keputusan desain sebelum diubah. **Temuan test/operasional:** spec lama mengalami timeout yang tidak konsisten; gate QA di spec memerlukan indikator kesiapan.

**UX-01 (kandidat, QA work):** dengan Test Cycle aktif tetapi prasyarat persetujuan belum selesai, buka panel QA lalu tekan tombol `Catat Persetujuan QA`. Yang diharapkan: label aksi menyatakan bahwa keputusan yang bisa dicatat saat itu adalah penolakan, atau menyebut keputusan QA secara netral. Yang terlihat: tombol tetap bernama `Catat Persetujuan QA`, sementara modal menonaktifkan `Setujui` dan menampilkan `Hanya penolakan yang dapat dicatat`. Bukti primer: trace repro terfokus dan kondisi `qaRejectOnly` pada `ReleaseAssurancePanel.tsx`. Status: kandidat UI/UX untuk review Owner; tidak mengubah kontrak/teks produk dalam task test-only.

## Rerun setelah sinkronisasi QA

Rerun terfokus flow/planning selesai: exit 0, **7 lulus, 0 gagal, 1 skip** (skip mobile flow SDLC disengaja di spec lama). Flow SDLC desktop melewati QA sign-off sampai keputusan rilis; tiga kasus planning desktop dan tiga mobile lulus. Rerun terfokus file QA selesai: exit 0, **12 lulus, 0 gagal, 0 skip**. Run penuh Antigravity setelah perubahan selesai dengan 51/10/1; repro terfokus role dan jadwal masih berjalan. G5 belum diterima.

## Quality review (AI-010) dan handoff

- **Reuse:** runner/seed/Playwright existing dipakai. Helper login lokal serupa spec lama; kandidat refactor terpisah setelah stabil.
- **Overlap:** spec baru menambah area auth, Workspace, folder, Reports; Task Hub search/view melengkapi spec Feature lama.
- **Kode usang:** tidak ditemukan pada file baru; discovery menemukan seluruh spec baru. Satu assertion spec lama diperbarui mengikuti dua mode keputusan yang sudah ada.
- **Tes:** E3/E4 ada untuk slice baru, suite penuh masih gagal, 64 ID belum browser automated. Tidak ada test yang dihapus atau dilemahkan.
- **Dokumentasi:** Feature, katalog, TODO, laporan diperbarui; gate docs lulus.
- **Verifier independen:** Codex memeriksa log/trace primer dan kode; pemeriksaan verifier terpisah belum ada. Status G5 Berjalan, TODO In progress.

## Langkah berikutnya untuk Antigravity

Jalankan ulang suite penuh setelah triase spec lama. Untuk setiap gagal, simpan command, exit, role/route, expected/actual, trace, screenshot/video yang tidak tertimpa run berikutnya, serta kesimpulan dari response backend. Kerjakan 64 gap dalam slice terpisah sesuai [matriks](../features/E2E-BROWSER-COVERAGE/coverage.md). Jangan mengubah ekspektasi agar sekadar hijau.

## Pembaruan 2026-11-30 (Claude)

**Kenapa:** spec dan dokumen Feature ini hanya ada sebagai file belum di-commit di checkout lokal `codex/prd-mermaid-studio` (tertinggal 72 commit dari `main`, remote sudah dihapus). Di atas `main`, test H01/H03 akan gagal karena halaman Laporan dan Timeline Kapasitas Tim dihapus atas keputusan Owner 2026-11-18 (LEADER-PIPELINE-HUB P2) dan `/reports` kini dialihkan ke `/my-report`.

**Yang diubah (test-only dan dokumen; tanpa perubahan produk, RBAC, schema, atau migrasi):**

- File spec, Feature folder, laporan, entri TODO, dan baris katalog disalin ke branch `docs/report-status-e2e-cleanup` dari `main` 987ece3. Checkout lokal Codex tidak diubah.
- Test H01/H03 diganti: **H09/H10** membuka `/reports`, memastikan pengalihan ke Laporan Saya, mem-parse `GET /v1/me/work-report` dengan `MyWorkReportSchema`, lalu mencocokkan 6 kategori dan judul `Semua kerjaan (n)` dengan respons pada 390/768/1440. **H05/K07** membuat Admin Workspace di fixture, memastikan `GET /v1/leader/pipeline` 200 dan nama Feature dari respons tampil, lalu Developer melihat "Akses Leader Hub Terbatas" dan API yang sama menjawab 403.
- Assertion kesiapan `Persetujuan QA siap dicatat` di `e2e-sdlc-flow.spec.ts` (sinkronisasi dari triase 2026-11-19) ikut dipindahkan; UI pada `main` sudah menampilkan teks itu (`ReleaseAssurancePanel.tsx`).

**Eksekusi** (container cloud, Node 22.23.5, PostgreSQL 16 lokal disposable lewat `apps/web/e2e/run.mjs`, 88 migrasi kanonikal):

| Perintah                                                                                                       | Exit | Hasil                                                   |
| -------------------------------------------------------------------------------------------------------------- | ---: | ------------------------------------------------------- |
| `npm --prefix apps/web run test:e2e -- browser-coverage-folders-reports.spec.ts browser-coverage-auth.spec.ts` |    0 | 18 lulus, 0 gagal, 0 skip (desktop + mobile), 2,0 menit |
| `npm --prefix apps/web run test:e2e -- e2e-sdlc-flow.spec.ts`                                                  |    0 | 1 lulus, 1 skip (mobile, disengaja), 1,4 menit          |

**Belum dilakukan:** suite penuh belum dijalankan ulang di atas `main`, sehingga 10 kegagalan spec lama desktop dari run 2026-11-19 belum ditriase ulang. Approval Window plan ini mencatat baseline `e9fe34c1` dan scope satu entri TODO; pemindahan ke baseline `main` dan pembaruan status dokumen WORK-VISIBILITY perlu dikonfirmasi Owner. G5 belum diterima.

**Temuan UI (kandidat, belum diubah):** pada desktop 1440, tabel "Pipeline SDLC per Feature" di Leader Hub lebih lebar dari wadahnya (scrollWidth 1491 px vs 1054 px dengan data seed `db:seed:full`) sehingga kolom setelah "Task" terpotong; baris Feature dengan alasan panjang setinggi 285–325 px dengan ruang kosong. Komponen `TeamCapacityTimeline` tidak lagi dipakai halaman mana pun setelah Laporan dihapus.
