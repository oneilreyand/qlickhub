# QUICK — UX-OWNER-NAV Sidebar dikelompokkan per lingkup dan Owner/Admin mulai dari Leader Hub

**Status:** Selesai
**WRA:** 4/16 — perubahan navigasi lintas beberapa layar (1), satu lapisan frontend (1), halaman awal Owner/Admin berpindah ke Leader Hub (1), menu Bug & Tiket digabung dengan Tiket User (1); tanpa data, kontrak, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Owner/Admin bingung dengan menu sidebar.
- Bukti: audit kode `origin/main` @ 80ab2c78 (chat Owner, 2026-12-14):
  - Workspace switcher ada di atas semua menu, tetapi hanya Beranda, Task Hub, Tugas Saya, Tiket User, dan Pengaturan Workspace yang mengikuti workspace aktif; Bug & Tiket, Leader Hub, Laporan Saya, dan Tim & Akses lintas workspace (`apps/web/src/pages/*Page.tsx`: tidak membaca `activeWorkspaceId`).
  - Leader Hub disembunyikan bila peran di workspace aktif bukan Owner/Admin, padahal isinya lintas workspace (`Sidebar.tsx`, `canAccessLeaderHub`).
  - Leader Hub, alat utama Owner/Admin, ada di grup "Lainnya"; Beranda berjudul "Ikhtisar" sama dengan tab pertama Leader Hub (`OverviewStoreDashboard.tsx`).
  - "Bug & Tiket" dan "Tiket User" dua menu terpisah dengan nama mirip.
  - Galeri Komponen (badge Dev) tampil untuk Owner di Production.
  - Header menampilkan "Qlick Hub" di `/bugs` dan `/tickets` (`lib/utils/sectionLabel.ts`); `/tests` merender Work Hub berlabel "Pengujian"; `/requirements` alias Tugas Saya.
  - Kartu pintasan Beranda: dua kartu ke tujuan sama, kartu "QA & Traceability" untuk Owner membuka antrean planner, dan kartunya `div` dengan `onClick` (tidak bisa dibuka keyboard).
  - Kode collapse sidebar mati (`isExpanded = true`, `onHoverChange` tidak dipakai).
- Penyebab: menu bertambah per program tanpa penanda lingkup (lanjutan dari UX-NAV-CLARITY).

## Perubahan

- File/path: `apps/web/src/components/layout/Sidebar.tsx` dan test-nya; `apps/web/src/lib/utils/navAccess.ts` (baru) dan test-nya; `apps/web/src/lib/utils/sectionLabel.ts` dan test-nya; `apps/web/src/pages/WorkHubPage.tsx`; `apps/web/src/components/ui/organisms/OverviewStoreDashboard.tsx` dan test-nya; `apps/web/src/lib/hooks/useWorkspaceRootFeatures.ts` (baru); `apps/web/e2e/specs/ux-owner-nav.spec.ts` (baru); `apps/web/src/components/ui/molecules/BugTicketNavTabs.tsx` (baru) dan test-nya; `apps/web/src/pages/BugHubPage.tsx`; `apps/web/src/pages/TicketsPage.tsx`; `apps/web/src/app/App.tsx`; `apps/web/src/app/__tests__/AppRoutes.test.tsx`; test layout/page yang terdampak; helper login di `apps/web/e2e/specs/*.spec.ts` (menerima `/work` atau `/leader-hub` setelah login); `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` bila memuat daftar menu; kartu ini.
- Isi:
  - Sidebar dikelompokkan: **Workspace ini** (Beranda, Task Hub, Tugas Saya), **Semua workspace** (Leader Hub, Bug & Tiket, Laporan Saya), **Kelola** (Tim & Akses, Pengaturan Workspace, Galeri Komponen). Grup "Lainnya" dihapus.
  - Leader Hub tampil bila pengguna Owner/Admin di minimal satu workspace (sama dengan Tim & Akses). Badge "Leader" dihapus.
  - Owner/Admin workspace aktif: menu Beranda disembunyikan dan `/work` (tab overview) dialihkan ke `/leader-hub`. Peran lain tetap melihat Beranda.
  - Satu menu "Bug & Tiket" untuk `/bugs` dan `/tickets`; kedua halaman memakai tab "Bug" / "Tiket user" (tab Tiket user hanya untuk peran yang boleh membaca tiket: Owner, Admin, QA). Support tetap hanya melihat Tiket User.
  - Galeri Komponen hanya tampil di build development (`import.meta.env.DEV`); route tetap ada.
  - Beranda: judul "Beranda" (bukan "Ikhtisar"); kartu pintasan yang duplikat dengan sidebar dihapus.
  - Beranda menghitung dari semua Feature root Workspace (dibaca per halaman lewat API daftar Task yang sudah ada), bukan hanya 100 pertama; daftar disimpan lokal sehingga tidak menimpa daftar Task Hub di store; error tampil dengan tombol Coba Lagi.
  - Header: `/bugs` dan `/tickets` berlabel "Bug & Tiket"; `/tests` → redirect `/work?tab=tasks`, `/requirements` → redirect `/my-tasks`.
  - Hapus kode collapse sidebar yang mati.
- Bukan scope: API, kontrak, otorisasi backend (UI visibility bukan otorisasi; backend tetap menegakkan akses Leader Hub, tiket, dan bug), halaman Panduan Alur Kerja (sengaja disembunyikan lewat `featureVisibility`), `TaskReportDashboard` (dipertahankan oleh ADR-024), pembuatan Feature (kartu SINGLE-FEATURE-ENTRY).

Policy: `UI-001`, `UI-002`, `AUTH-001` (UI visibility bukan otorisasi), `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                                                     | Bukti (E-level) | Perintah / observasi                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | --------------------------------------------------------- |
| AC-1: Sidebar Owner/Admin menampilkan grup Workspace ini (Task Hub, Tugas Saya), Semua workspace (Leader Hub, Bug & Tiket, Laporan Saya), Kelola (Tim & Akses, Pengaturan Workspace); tidak ada grup "Lainnya" dan tidak ada menu Tiket User terpisah. | E2              | `Sidebar.test.tsx`                                        |
| AC-2: Leader Hub tetap tampil saat workspace aktif berperan Dev bila pengguna Owner/Admin di workspace lain; tidak tampil bila tidak Owner/Admin di mana pun.                                                                                          | E2              | `Sidebar.test.tsx`                                        |
| AC-3: Owner/Admin yang membuka `/work` atau `/work?tab=overview` diarahkan ke `/leader-hub`; PO/Dev/QA tetap melihat Beranda berjudul "Beranda".                                                                                                       | E2              | `WorkHubPage.test.tsx`, `OverviewStoreDashboard.test.tsx` |
| AC-4: Menu Bug & Tiket aktif di `/bugs` dan `/tickets`; kedua halaman menampilkan tab Bug / Tiket user untuk Owner/Admin/QA; PO/Dev tidak melihat tab Tiket user.                                                                                      | E2              | `BugTicketNavTabs.test.tsx`, `Sidebar.test.tsx`           |
| AC-5: Galeri Komponen tidak tampil di build non-development.                                                                                                                                                                                           | E2              | `Sidebar.test.tsx` (`vi.stubEnv('DEV', false)`)           |
| AC-6: Header berlabel "Bug & Tiket" di `/bugs` dan `/tickets`; `/tests` dan `/requirements` menjadi redirect.                                                                                                                                          | E2              | `sectionLabel.test.ts`, `AppRoutes.test.tsx`              |
| AC-8: Beranda menghitung semua Feature root walau lebih dari 100 (dua halaman → 150) dan menampilkan error + Coba Lagi bila API gagal.                                                                                                                 | E2              | `OverviewStoreDashboard.test.tsx`                         |
| AC-7: Typecheck, lint, theme, docs governance, dan suite web lulus.                                                                                                                                                                                    | E2, E4          | `npm run validate`, `npx vitest run` di `apps/web`        |

## Approval Window

- Task / baseline: UX-OWNER-NAV @ 6ec2db01
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge ke `main` sampai Owner memutuskan
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, otorisasi backend, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-14 — "ok kerjakan semua" atas usulan audit sidebar dan alur E2E Owner/Admin.

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` (8 shard) — exit 0 — 1.016 test lulus, 0 gagal, 0 skip (termasuk `Sidebar.test` 18, `Header.test` 9, `WorkHubPage.test` 6, `OverviewStoreDashboard.test` 7, `BugTicketNavTabs.test` 2, `navAccess.test` 4, `AppRoutes.test` 4).
- `npx tsc --noEmit -p apps/web/tsconfig.json` — exit 0.
- `npx eslint` pada file yang diubah — 0 error, 1 warning lama (`OverviewStoreDashboard.tsx` `startOfMonth`, sudah ada sebelumnya).
- `npm run docs:check`, `npm run docs:completeness` (0 gap baru), `npm run theme:check` — lulus.
- `npx vite build` di `apps/web` — exit 0.
- PR dan tier: Tier 1 (tidak menyentuh path `quality/tier2-paths.txt`); tanpa merge sampai Owner memutuskan.
- Menu aktif memakai `aria-current="page"` mengikuti aturan aktif Sidebar (Bug & Tiket juga aktif di `/tickets`); dicek di `Sidebar.test`.
- E2E Playwright (Chrome, PostgreSQL 16 sekali pakai, `node e2e/run.mjs` per file spec, desktop + iPhone 13) — exit 0 — 87 lulus, 0 gagal: `ux-owner-nav.spec.ts` 8 (baru: Owner mendarat di Leader Hub dengan grup menu, Bug ↔ Tiket user di satu menu, Leader Hub tetap ada di workspace tempat Admin berperan Dev, PO tetap punya Beranda), plus 79 spec lama (auth 6, folders-reports 12, bug-sources 4, e2e-sdlc-flow 1, feature-planning 6, leader-hub 6, open-claim 8, qa-page-work 12, qa-role-isolation 6, subtask-assignee-sync 2, subtask-feature-schedule 12, user-tickets 4). Helper login E2E menerima `/work` atau `/leader-hub`.
- Cek visual: screenshot desktop 1280 dan HP (iPhone 13, 390) untuk Leader Hub Owner, Bug & Tiket, Tiket user, dan Beranda PO — grup menu, drawer HP, dan tab Bug/Tiket user tampil benar. Gambar banner Beranda tidak tampil di sandbox karena host gambar diblokir jaringan uji, bukan dari perubahan ini.
- Regresi ditemukan saat UXP-2 (2026-12-15): menghapus pola `/tests` di `sectionLabel.ts` juga menghapus label halaman `/tests/cases/*`, sehingga header tertulis "Qlick Hub". Pola `/tests/` dipulihkan untuk halaman Test Case (label "Pengujian"); `Header.test.tsx` menambah dua kasus.
- Gap: tablet 768 tidak dipotret terpisah (layout sama dengan HP di bawah 1024px).
