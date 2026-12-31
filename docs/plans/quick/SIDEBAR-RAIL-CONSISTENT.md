# QUICK — SIDEBAR-RAIL-CONSISTENT Satu perilaku sidebar di semua halaman

**Status:** Selesai
**WRA:** 3/16 — menyentuh shell aplikasi (1), satu lapisan frontend (1), perilaku sidebar desktop berubah (1); tanpa data, kontrak, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: sidebar tidak mengecil di Task Hub, dan di menu lain sidebar yang terbuka menutupi konten.
- Bukti: chat Owner 2026-12-31; pengukuran Chromium 1280px @ 50ae6571: Task Hub sidebar 240px saat diam; delapan halaman lain `main` tetap di x=56 lebar 1224px saat sidebar 240px (184px tertutup).
- Penyebab: UI-LIGHT-MOTION mengunci sidebar penuh pada halaman berfolder dan melebarkan panel di atas konten.

## Perubahan

- File/path: `apps/web/src/components/layout/{AppLayout,Sidebar}.tsx`; `apps/web/src/components/ui/molecules/Drawer.tsx`; `apps/web/src/lib/utils/sidebarRail.ts` (komentar); `apps/web/src/index.css`; test terkait; `apps/web/e2e/specs/sidebar-rail.spec.ts` (baru); `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`; kartu ini.
- Isi: rel 56px di semua halaman termasuk Task Hub dan Feature; saat terbuka konten menyempit; tombol sematkan di semua halaman; ikon folder di rel sebagai petunjuk; `Drawer` yang menyisakan sidebar mengikuti lebar sidebar lewat `--app-sidebar-width`.
- Bukan scope: perilaku HP dan layar sentuh, isi menu, daftar folder.

Policy: `UI-001`, `UI-002`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                          | Bukti (E-level) | Perintah / observasi                           |
| --------------------------------------------------------------------------- | --------------- | ---------------------------------------------- |
| AC-1: Sidebar 56px saat diam di semua halaman, termasuk Task Hub.           | E2, E4          | `SidebarRail.test.tsx`, `sidebar-rail.spec.ts` |
| AC-2: Saat terbuka tepi kiri konten sama dengan tepi kanan sidebar (240px). | E4              | `sidebar-rail.spec.ts`                         |
| AC-3: Sematan tersedia dan berlaku di Task Hub.                             | E2, E4          | `SidebarRail.test.tsx`, `sidebar-rail.spec.ts` |
| AC-4: Drawer mengikuti lebar sidebar.                                       | E2              | `Drawer.test.tsx`                              |

## Approval Window

- Task / baseline: SIDEBAR-RAIL-CONSISTENT @ 50ae6571
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → PR → auto-merge (tier 1) → deploy Production dari `main`
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, otorisasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-31 — "ok perbaiki", menjawab usulan perbaikan lewat PR baru yang langsung naik ke `main` dan Production setelah cek lulus.

## Hasil

- `npx vitest run` di `apps/web` — exit 0 — 1.230 lulus, 0 gagal (207 file).
- E2E `node e2e/run.mjs` (Chromium desktop + iPhone 13, API asli, PostgreSQL 16 sekali pakai) — exit 0 — 142 lulus, 0 gagal, 2 dilewati (satu karena rel hanya ada di desktop).
- `npm run validate`, `npm run sdlc:check`, `npm run quality:check` — lulus.
- Beban buka-tutup dengan 100 Feature di PostgreSQL (Chromium 1280px, build development): Task Hub 58 ms hitung tata letak per buka-tutup, 3 dari 285 frame di atas 34 ms; detail Feature 11 ms, 0 dari 290; Leader Hub 60 ms, 11 dari 255. CPU diperlambat 4x: 94, 51, dan 98 ms; frame di atas 34 ms 54/202, 10/259, 41/194. Tidak ada geser horizontal halaman.
- PR dan tier: Tier 1 (tidak menyentuh `quality/tier2-paths.txt`).
- Gap: Firefox dan Safari belum dicek; di perangkat lambat animasi dengan tabel panjang terasa kurang mulus, sematan menghindarinya.
