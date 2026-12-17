# QUICK — UI-SELECT-AND-TOOLBAR-POLISH Perbaikan Double Chevron `Select`, Tinggi Pill `twMerge`, & Overlap `+ Subtask`

**Status:** Selesai
**WRA:** 2/16 — UI fix murni (Tier 1) pada atom `Select`/`Button`, CSS base, `FeaturePropertiesBar`, dan toolbar `SubtaskList` tanpa perubahan API/schema/otorisasi.
**Applicable Policy IDs:** UI-001, UI-003, UI-004, UI-005, SDLC-002, AI-020

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala (ditemukan saat Read-Only UAT Production `https://qlickhub.vercel.app`):
  1. `<select>` pada `Select.tsx` menampilkan chevron ganda (panah picker bawaan Chromium WebView di sebelah teks + ikon SVG `<ChevronDown>`) serta celah inline `4.5px` pada `#task-status-filter`.
  2. Pil Status/Prioritas/Folder di `FeaturePropertiesBar` memiliki tinggi `54px` (lebih tinggi dari tombol Tanggal `34px`) dan tombol `+ Subtask` di `SubtaskList` tertahan di `44px` karena override `min-h-0` / `min-h-[34px]` kalah oleh `min-h-[44px]` akibat penggabungan string tanpa `twMerge`.
  3. Toolbar aksi di `SubtaskList` memakai `shrink-0` sehingga pada viewport `1280×800` tombol `+ Subtask` menabrak tepi kiri Sticky Context Rail sebesar `~13.27px`.
- Bukti: Inspeksi DOM, `boundingBox()`, dan bundle stylesheet produksi `index-BVVNnOo1.css` pada Production `https://qlickhub.vercel.app`.
- Penyebab: String interpolation `className` pada `Select.tsx` dan `Button.tsx`, `<select>` default `inline-block` + kurangnya reset `::picker-icon`, serta `shrink-0` di toolbar `SubtaskList.tsx`.

## Perubahan

- `apps/web/src/components/ui/atoms/Select.tsx` + `apps/web/src/components/ui/atoms/__tests__/Select.test.tsx`: pakai `twMerge`, tambahkan `block`, dukung `chevronClassName`.
- `apps/web/src/components/ui/atoms/Button.tsx`: pakai `twMerge` untuk penggabungan `className`.
- `apps/web/src/index.css`: tambah reset `select.appearance-none::-ms-expand` dan `select.appearance-none::picker-icon` di `@layer base`.
- `apps/web/src/components/ui/organisms/taskDetail/FeaturePropertiesBar.tsx`: rapikan `chevronClassName="right-0.5"` dan `pr-5 dark:border-0` agar `twMerge` menyelaraskan tinggi pil `34px`.
- `apps/web/src/components/ui/organisms/SubtaskList.tsx`: hapus `shrink-0` pada wrapper aksi toolbar agar wrap rapi di `1280px` tanpa overlap rail.
- `docs/plans/quick/UI-SELECT-AND-TOOLBAR-POLISH.md`: Quick Card `SDLC-002`.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | ------------------------------- | -------------------- |
| AC-1 `Select` & `Button` merge kelas override secara deterministik (`min-h-0` mengalahkan `min-h-[44px]`) | E2 | `Select.test.tsx` + `Button.test.tsx` |
| AC-2 Typecheck, seluruh Vitest `apps/web`, lint, theme, docs, & build lulus | E2 | `typecheck`, full `vitest run`, `lint`, `theme:check`, `docs:check`, `docs:completeness`, `build:web`, CI `verify` & `e2e` |
| AC-3 Verifikasi di browser pasca-deploy: tidak ada double chevron & `+ Subtask` tidak overlap rail `1280×800` | E4 | Inspeksi browser `https://qlickhub.vercel.app` setelah merge |

## Approval Window

- Task / baseline: UI-SELECT-AND-TOOLBAR-POLISH @ `origin/main` (`aee159e5`)
- Path yang diizinkan: `apps/web/src/components/ui/atoms/{Select,Button}.tsx`, `apps/web/src/components/ui/atoms/__tests__/Select.test.tsx`, `apps/web/src/index.css`, `apps/web/src/components/ui/organisms/taskDetail/FeaturePropertiesBar.tsx`, `apps/web/src/components/ui/organisms/SubtaskList.tsx`, `docs/plans/quick/UI-SELECT-AND-TOOLBAR-POLISH.md`
- Urutan aksi: edit → test & checks → commit → PR → auto-merge (Tier 1) → re-check browser
- Masa berlaku dan stop condition: Selesai untuk PR fix UI tersebut; berhenti jika ada test, docs check, atau CI yang gagal.

**Disetujui:** Owner (user), 2026-12-17 ("ok kerjakan" setelah peninjauan Plan + WRA + Decision Snapshot)

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run typecheck` — exit 0 — pass (0 errors)
  - `npm --prefix apps/web run test -- --run --maxWorkers=4` — exit 0 — 186 files, 1099 passed, 0 failed, 0 skipped
  - `npm run lint` — exit 0 — 0 errors, 15 pre-existing warnings
  - `npm run theme:check` — exit 0 — `Theme coverage check passed.`
  - `npm run docs:check` — exit 0 — `Documentation governance passed.` (12/12 tests)
  - `npm run docs:completeness` — exit 0 — `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `npm run build:web` — exit 0 — built in 35.97s; CSS emit `select.appearance-none::picker-icon{display:none;content:""}` terkonfirmasi
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`).
- Gap: Verifikasi browser pasca-deploy di Production (`https://qlickhub.vercel.app`) dijalankan setelah merge.
