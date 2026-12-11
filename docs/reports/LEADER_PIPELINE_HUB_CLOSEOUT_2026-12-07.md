# LEADER-PIPELINE-HUB — Penutupan build, E4 browser, dan triase E2E (2026-12-07)

## Task

Menutup tahap Build LEADER-PIPELINE-HUB (P8–P12 sudah di `main`), menambah bukti E4 browser untuk Leader Hub, menjalankan ulang suite E2E penuh dan mentriase 10 kegagalan lama (E2E-BROWSER-COVERAGE T1), memeriksa Production read-only (T2), dan memperbaiki overflow 320 px (HEADER-320-OVERFLOW).

## Outcome

- Semua phase Leader Hub kecuali P7 (ditunda) ada di `main` dan ter-deploy. Stage Tracker: Build dan Test & Review **Menunggu persetujuan**, Release & Close **Draft**.
- Spec baru `apps/web/e2e/specs/leader-hub.spec.ts`: 6/6 di desktop dan ponsel.
- Suite penuh di `main` @ `e4dbaa4`: **65 lulus, 0 gagal, 1 skip disengaja**. Kesepuluh kegagalan lama lulus, dan pengulangan 3× **54/54**. Tidak ada akar bug produk.
- Production `/v1/health`: migrasi terakhir `20261119000104`, 88 applied (T2 terjawab). Bundle frontend memuat P10–P12.
- Header aplikasi dan tombol periode Alur & Kualitas muat di 320 px.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** LEADER-PIPELINE-HUB Tahap 4→5/6 (Jalur Penuh); E2E-BROWSER-COVERAGE Tahap 5; Quick Card [HEADER-320-OVERFLOW](../plans/quick/HEADER-320-OVERFLOW.md).
- **Work Readiness Assessment:** spec E2E dan dokumen 2/16 (`Ready`); HEADER-320-OVERFLOW 1/16 (`Ready`).
- **User plan approval:** reyand (Owner), 2026-12-07, "bisa kita kerjakan langsung semuanya" atas daftar kerja berikutnya.
- **Approval Window / high-risk decisions:** tanpa migrasi, tanpa perubahan otorisasi. Production hanya dibaca: GET `/v1/health` dan aset JS. Tidak ada login, Ping, atau mutasi.
- **Agent capability and access:** Claude (cloud) menjalankan PostgreSQL 16, API, Vite dan Chromium lokal. Production hanya bisa dijangkau lewat browser bawaan di komputer Owner, tanpa sesi login.
- **AC-to-evidence matrix:**

| Acceptance Criterion       | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                | Verification status                         |
| -------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------- |
| AC-8.1 Beban kerja         | E4 / E4                                    | `leader-hub.spec.ts` (baris anggota dari `/leader/workload`), desktop + ponsel  | Accepted with gaps (menunggu review G5)     |
| AC-9.1 Hambatan            | E4 / E4                                    | `leader-hub.spec.ts` (hambatan dari `/leader/blockers` tampil)                  | Accepted with gaps                          |
| AC-10.1 Alur & Kualitas    | E4 / E4                                    | `leader-hub.spec.ts` (kartu staging = `/leader/quality-board`, baris Feature)   | Accepted with gaps                          |
| AC-11.1 Laporan tim        | E4 / E4                                    | `leader-hub.spec.ts` (Feature terhambat dari `/leader/team-report`, Salin teks) | Accepted with gaps                          |
| AC-12.1 Detail Feature     | E4 / E4                                    | `leader-hub.spec.ts` (klik dari Ikhtisar, 9 tahap, Subtask, Ping PIC)           | Accepted with gaps                          |
| Otorisasi tab baru         | E3 / E4                                    | Developer: 403 di 5 endpoint dan tampilan "Akses Leader Hub Terbatas"           | Accepted                                    |
| E2E T1 (10 kegagalan lama) | E4 / E4                                    | suite penuh 65/0/1 + `--repeat-each=3` 54/54                                    | Accepted with gaps (64 gap katalog terbuka) |

- **Evidence outcomes:** lihat Validation. Tidak ada kegagalan, sehingga tidak ada Bug baru.
- **Change Impact Map:** Feature — `apps/web/e2e/specs/leader-hub.spec.ts` (test saja); `Header.tsx` (semua halaman, hanya < 640 px); `LeaderQualityTab.tsx` (kelas tombol); dokumen LPH, E2E-BROWSER-COVERAGE, katalog.
- **Decision Snapshot:** triase dengan menjalankan ulang tanpa mengubah ekspektasi, lalu mengulang 3× untuk menolak flaky. Smoke Production dengan login diserahkan ke Owner, karena Claude tidak memasukkan kata sandi.
- **Agent handoff and independent verification:** executor Claude; verifier independen untuk G5 belum ada.
- **Quality review:** spec memakai seed sendiri (tidak bergantung data lain) dan membandingkan UI dengan respons endpoint, bukan angka tetap. Tidak ada kode mati baru.
- **Cross-layer quality gates:** responsif dicek di ponsel (E2E mobile-chromium tanpa overflow) dan 320 px (Playwright, 7 halaman). Tidak ada perubahan query atau data.

## Source of truth and impact

- **Applicable SSoT:** [LEADER-PIPELINE-HUB](../features/LEADER-PIPELINE-HUB/README.md), [E2E-BROWSER-COVERAGE](../features/E2E-BROWSER-COVERAGE/README.md), ADR-044/045 (tidak berubah).
- **Policy IDs:** SDLC-001, TEST-001, UI-001, AUTH-011, RELEASE-001.
- **Data/interface impact:** None.
- **Authorization impact:** None (hanya diverifikasi).
- **Migration risk:** None.

## Changed files

- `apps/web/e2e/specs/leader-hub.spec.ts` — E4 browser Leader Hub (tab, Detail Feature, penolakan Developer, ponsel).
- `apps/web/src/components/layout/Header.tsx` — label bagian dapat terpotong; tombol kanan tidak menyusut.
- `apps/web/src/features/leader/LeaderQualityTab.tsx` — tombol periode muat di 320 px.
- `docs/features/LEADER-PIPELINE-HUB/{README,breakdown,testing,release}.md` — status, bukti, daftar PR, verifikasi Production.
- `docs/features/E2E-BROWSER-COVERAGE/{README,testing}.md`, `phases/PHASE-01.md` — hasil triase T1.
- `docs/features/FEATURE_CATALOG.md`, `docs/plans/quick/HEADER-320-OVERFLOW.md`, laporan ini.

## Validation

- `npm --prefix apps/web run test:e2e` (`main` @ `e4dbaa4`, PostgreSQL 16 disposable, Chromium desktop + iPhone 13) — exit 0 — 65 lulus, 0 gagal, 1 skip (alur SDLC penuh hanya desktop, disengaja), 12,8 menit.
- `npm --prefix apps/web run test:e2e -- leader-hub.spec.ts` — exit 0 — 6/6.
- `… -- qa-page-work.spec.ts qa-role-isolation.spec.ts subtask-feature-schedule.spec.ts leader-hub.spec.ts --project=desktop-chromium --repeat-each=3` — exit 0 — 54/54, 6,0 menit.
- Setelah perbaikan Header: `… -- leader-hub.spec.ts browser-coverage-auth.spec.ts` — exit 0 — 12/12; `npx vitest run` (apps/web) — 969/0/0 (164 file); `tsc --noEmit` — 0.
- Playwright 320×700 di tujuh halaman: `scrollWidth` 320 di semuanya (sebelumnya 322/337/321 di tiga halaman).
- Production (browser bawaan Owner, tanpa login): `/v1/health` ok, migrasi `20261119000104`, 88 applied; bundle `leaderService-Dgkj34HY.js`, `LeaderHubPage-DDdl0BqK.js`, `LeaderFeatureDetailPage-DCVWjHrf.js`.
- Peringatan runtime: Firebase Admin memakai project ID contoh di environment test; permintaan ke `res.cloudinary.com` ditolak proxy sandbox (aset gambar, tidak memengaruhi assertion).

## Risks or follow-up

- Smoke Production dengan login sebagai Owner/Admin (lima tab + satu Detail Feature, tanpa Ping) belum dilakukan.
- Review independen G5 untuk LEADER-PIPELINE-HUB dan E2E-BROWSER-COVERAGE belum ada.
- 64 gap katalog E2E-BROWSER-COVERAGE tetap terbuka.

## Human decision summary

Build Leader Hub selesai dan teruji di browser. Kesepuluh kegagalan E2E lama tidak terulang dalam empat run, jadi bukan bug produk. Yang masih butuh Owner/PO: menerima G5 (atau menunjuk verifier), smoke Production dengan login, keputusan rilis PO, dan penutupan G6.

## TODO update

- WORK-VISIBILITY / LEADER-PIPELINE-HUB → `In progress` (menunggu G5/G6; MEMBER-ACCESS-HUB P7 dikerjakan terpisah).
