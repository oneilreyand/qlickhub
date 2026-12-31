# QUICK — UI-LIGHT-MOTION Efek ringan pada sidebar, penanda aktif, kartu, dan tombol

**Status:** Selesai
**WRA:** 3/16 — menyentuh shell dan komponen bersama (1), satu lapisan frontend (1), perilaku sidebar desktop berubah (1); tanpa data, kontrak, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Owner ingin aplikasi terasa segar dan menarik dengan efek yang ringan, misalnya sidebar yang membesar dan mengecil saat di-hover.
- Bukti: chat Owner 2026-12-30; `Sidebar.tsx` memakai `backdrop-blur-md` pada latar `bg-white/95` dan `transition-all` di elemen akar @ eb08cc64.
- Penyebab: belum ada pola gerak bersama; penanda menu dan tab aktif berpindah tanpa transisi.

## Perubahan

- File/path: `apps/web/src/components/layout/{AppLayout,Sidebar,WorkspaceSwitcher}.tsx`; `apps/web/src/components/ui/atoms/{Button,IconButton}.tsx`; `apps/web/src/components/ui/molecules/Tabs.tsx`; `ScheduleFeatureCard.tsx`, `ReportSummaryCards.tsx`, `LeaderWorkloadView.tsx`, `OverviewStoreDashboard.tsx` (kelas kartu saja); `apps/web/src/lib/hooks/useSlidingIndicator.ts` (baru); `apps/web/src/lib/utils/sidebarRail.ts` (baru); `apps/web/src/index.css`; test terkait; `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`; kartu ini.
- Bukan scope: konten masuk berurutan, animasi centang, blur dan `transition-all` di luar sidebar/tombol/tab, `AnimatedCounter`, `calm-colors.css`.

Policy: `UI-001`, `UI-002`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                      | Bukti (E-level) | Perintah / observasi                                    |
| ----------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------- |
| AC-1: Sidebar 56px melebar ke 240px saat hover, fokus keyboard, atau pemilih workspace terbuka, tanpa menggeser konten. | E2              | Chromium: ukuran panel dan `main`                       |
| AC-2: Sematan tersimpan; Task Hub/Feature dan layar sentuh memakai Sidebar penuh.                                       | E2              | `SidebarRail.test.tsx`, `sidebarRail.test.ts`, Chromium |
| AC-3: Penanda menu dan tab aktif bergeser dan pas pada item aktif; teks tetap terbaca.                                  | E2              | `useSlidingIndicator.test.tsx`, Chromium                |
| AC-4: Gerak baru berhenti pada `prefers-reduced-motion`.                                                                | E2              | Chromium `reduced_motion=reduce`                        |
| AC-5: Typecheck, lint, theme, docs, dan suite web lulus.                                                                | E2              | lihat Hasil                                             |

## Approval Window

- Task / baseline: UI-LIGHT-MOTION @ b00d05a5 (`main`); dikerjakan awalnya di atas eb08cc64 (`trial/calm-blue`)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → PR → auto-merge (tier 1) → deploy Production dari `main`
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, otorisasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-30 — "itu saja", menjawab tawaran mengerjakan tahap pertama (nomor 1, 2, 4, dan perapian blur sidebar) di branch lokal terpisah. Merge dan deploy: Owner melalui chat, 2026-12-31 — "naikkan ke main dan deploy".

## Hasil

- `npx vitest run` di `apps/web` — exit 0 — 1.225 lulus, 0 gagal (206 file), di atas b00d05a5.
- `npx tsc --noEmit`, `npx eslint apps/web/src --quiet`, `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness`, `npx vite build` — lulus.
- Chromium 1280×800 pada build produksi dengan API tiruan: panel 56 → 240px sementara `main` tetap di x=56; penanda tepat di menu aktif; Task Hub 240px; sentuh 240px tanpa tombol sematan; gerak dikurangi langsung 240px dengan durasi transisi 0s. Drawer HP 390px dicek lewat screenshot.
- Dua cacat ditemukan dan diperbaiki saat cek visual: penanda menu bergeser 6px, dan penanda menutupi teks menu aktif.
- E2E `node e2e/run.mjs` (Chromium desktop + iPhone 13, API asli, PostgreSQL 16 sekali pakai) — exit 0 — 141 lulus, 0 gagal, 1 dilewati.
- `npm run validate`, `npm run sdlc:check -- --base origin/main`, `npm run quality:check -- --base origin/main` — lulus.
- PR dan tier: Tier 1 (tidak menyentuh `quality/tier2-paths.txt`).
- Gap: Firefox dan Safari belum dicek; penanda antara halaman Bug dan Tiket user tidak bergeser karena keduanya halaman terpisah; tablet 768 tidak dipotret.
