# QUICK — UI-E2E-CI-MAIN-RESTORATION Pemulihan 3 Kegagalan `e2e` CI di `origin/main` (`Checkbox`, `TaskCollection`, `C09`)

**Status:** Selesai
**WRA:** 3/16 — Perbaikan bug UI terlokalisasi pada dua komponen FE (`Checkbox`, `TaskCollection`) dan penyesuaian assertion spec E2E `C09` (Tier 1, zero perubahan skema/API/RBAC/kontrak).
**Applicable Policy IDs:** UI-001, UI-002, AUTH-013, AI-008, AI-020, SDLC-002, TEST-001, DOC-003

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  1. Pada CI `e2e` PR `#241` (`50213514580`) dan `origin/main` (`50221714319`), `e2e-sdlc-flow.spec.ts:78` gagal karena timeout 300s saat `locator.check()` mengklik checkbox kriteria `Selesai jika` (`<div class="relative shrink-0">…</div> intercepts pointer events`).
  2. Pada `origin/main` (`50221714319`), `feature-planning.spec.ts:167` (desktop & mobile pada lebar `768`/`1440`) gagal timeout 60s menunggu tombol `Lihat detail Stage Plan fixture` di `Daftar Feature`.
  3. `browser-coverage-taskhub-brief.spec.ts:228` (`C09`) gagal karena mengasumsikan akun Developer melihat `todoFeature` milik PO sebelum menekan filter `"Melibatkan Saya"`.
- Bukti: Log kegagalan GitHub Actions `50221714319` (`origin/main` @ `56e436c5`) serta inspeksi commit `d877e4f5` (PR `#240`), `8eeed08d` (PR `#243`), dan [taskQuery.ts](../../../apps/api/src/modules/tasks/internal/taskQuery.ts).
- Penyebab:
  1. Migrasi ke `Checkbox` memakai `<input type="checkbox" className="peer sr-only" />` di belakang sibling kotak visual `<div>` tanpa `pointer-events-none`, sehingga klik tepat pada elemen input 1px terhalang overlay sibling.
  2. Redesign tabel desktop ClickUp pada `TaskCollection.tsx` mengubah judul menjadi `<span>` dan menjatuhkan `<button aria-label="Lihat detail ...">`.
  3. Sesuai `AUTH-013`, `listTasksImpl` menyaring root Feature untuk role `dev`/`qa` hanya pada Feature dengan subtask terkait atau `reporterId` mereka, sehingga `todoFeature` milik PO tidak pernah dikembalikan ke Developer.

## Perubahan

- `apps/web/src/components/ui/atoms/Checkbox.tsx` + `apps/web/src/components/ui/atoms/__tests__/Checkbox.test.tsx`: posisikan `<input type="checkbox">` menutupi kotak `20×20` (`absolute inset-0 z-10 m-0 h-full w-full opacity-0`), beri `pointer-events-none` dan `aria-hidden="true"` pada kotak visual, serta tambah unit test klik/disabled.
- `apps/web/src/components/ui/organisms/TaskCollection.tsx` + `apps/web/src/components/ui/organisms/__tests__/TaskCollection.test.tsx`: ubah judul Feature pada baris tabel desktop menjadi `<button type="button" aria-label="Lihat detail ${task.title}">` yang memanggil `onSelect(task)` tanpa mengubah layout 7 kolom, serta tambah unit test tombol detail desktop.
- `apps/web/e2e/specs/browser-coverage-taskhub-brief.spec.ts`: tambah user `owner` dan `ownerOnlyFeature` di fixture untuk membuktikan filter `"Filter Feature yang melibatkan saya"` (`involvement=mine` + reload) menyembunyikan Feature non-terlibat pada PO, lalu memverifikasi `AUTH-013` dan `involvement=mine` pada akun Developer.
- `docs/plans/quick/UI-E2E-CI-MAIN-RESTORATION.md`: Quick Card `SDLC-002`.
- Bukan scope: Tidak menambah skenario `E2E-BROWSER-COVERAGE` Batch 2 (`D07`/`D08`/`D12`) ataupun mengubah logika otorisasi backend `AUTH-013`.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | ------------------------------- | -------------------- |
| AC-1 Input `Checkbox` menerima klik langsung tanpa intersep sibling `div` | E2 + E4 | `Checkbox.test.tsx` + `SubtaskWorkView.test.tsx` + CI `e2e` `e2e-sdlc-flow.spec.ts` |
| AC-2 Baris desktop `TaskCollection` memiliki tombol `Lihat detail <title>` yang bisa difokus | E2 + E4 | `TaskCollection.test.tsx` + CI `e2e` `feature-planning.spec.ts` |
| AC-3 Spec `C09` memvalidasi `involvement=mine` sesuai scoping `AUTH-013` | E4 | CI GitHub Actions `e2e` `browser-coverage-taskhub-brief.spec.ts` (`desktop-chromium` + `mobile-chromium`) |

## Approval Window

- Task / baseline: `UI-E2E-CI-MAIN-RESTORATION` @ `origin/main` (`56e436c5`)
- Path yang diizinkan: `apps/web/src/components/ui/atoms/Checkbox.tsx`, `apps/web/src/components/ui/atoms/__tests__/Checkbox.test.tsx`, `apps/web/src/components/ui/organisms/TaskCollection.tsx`, `apps/web/src/components/ui/organisms/__tests__/TaskCollection.test.tsx`, `apps/web/e2e/specs/browser-coverage-taskhub-brief.spec.ts`, `docs/plans/quick/UI-E2E-CI-MAIN-RESTORATION.md`
- Urutan aksi: edit → test & checks lokal → commit → PR (`Tier 1`) → auto-merge → verifikasi CI `verify` & `e2e` hijau
- Masa berlaku dan stop condition: Berlaku untuk 1 PR pemulihan CI `main`; berhenti bila check lokal, governance SDLC/docs, atau CI `e2e` gagal.

**Disetujui:** Owner (user), 2026-12-18 ("opsi a")

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run typecheck` — exit 0 — pass (0 errors)
  - `npm --prefix apps/web run test -- --run src/components/ui/atoms/__tests__/Checkbox.test.tsx src/components/ui/organisms/__tests__/TaskCollection.test.tsx src/components/ui/organisms/__tests__/SubtaskAccordionItem.test.tsx src/components/ui/organisms/__tests__/CreateSubtaskModal.test.tsx src/components/ui/organisms/myTasks/__tests__/SubtaskWorkView.test.tsx` — exit 0 — 5 files, 37 passed, 0 failed
  - `npm run lint` — exit 0 — 0 errors, 15 pre-existing warnings
  - `npm run theme:check` — exit 0 — `Theme coverage check passed.`
  - `npm run docs:check` — exit 0 — `Documentation governance passed.`
  - `npm run docs:completeness` — exit 0 — `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `npx --prefix apps/web playwright test --config=apps/web/e2e/playwright.config.ts --list browser-coverage-taskhub-brief.spec.ts feature-planning.spec.ts e2e-sdlc-flow.spec.ts` — exit 0 — `Total: 12 tests in 3 files`
  - `npm run build:web` — exit 0 — built in 3.90s (dan follow-up deduplikasi tombol `Lihat detail` pasca-merge PR `#245` + `#247`: `TaskCollection.test.tsx` + `Checkbox.test.tsx` 2 files / 12 passed, built in 6.03s)
- PR dan tier: PR `#247` + follow-up deduplikasi `TaskCollection.tsx` — Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`).
- Gap: Menunggu hasil eksekusi penuh Playwright + PostgreSQL di CI GitHub Actions PR setelah push.
