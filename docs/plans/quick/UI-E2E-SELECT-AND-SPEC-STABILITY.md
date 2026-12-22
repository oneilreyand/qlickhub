# QUICK — UI-E2E-SELECT-AND-SPEC-STABILITY Perataan Vertikal `Select`, Stabilitas Race `H05 K07` / `clearCookies` E2E & Pencatatan UAT E4

**Status:** Selesai
**WRA:** 2/16 — Perbaikan minor styling `Select`, stabilitas test E2E, dan dokumentasi laporan UAT Production (Tier 1, zero API/schema/auth mutation).
**Applicable Policy IDs:** UI-001, UI-003, AI-008, AI-020, SDLC-002, TEST-001, DOC-003

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  1. Pada `#task-status-filter` di Production pasca-PR #234 (`5c0941a0`), teks `<select>` masih sedikit menempel di bagian atas kotak `44px` karena hanya memakai `min-h-[44px]` tanpa padding vertikal eksplisit.
  2. Pada CI `main` run `50089002832` (`aee159e5`), job `e2e` gagal `1/116` pada [browser-coverage-folders-reports.spec.ts:218](../../../apps/web/e2e/specs/browser-coverage-folders-reports.spec.ts) (`H05 K07` `response.json: No resource with given identifier found`) karena `waitForResponse` dipasang sebelum `login(admin)` yang langsung memicu navigasi `/leader-hub` lalu tertimpa `page.goto('/leader-hub')`, serta `clearCookies()` di 4 spec dijalankan sebelum navigasi `about:blank`.
  3. Hasil Read-Only UAT Production `FEAT-PO-CLICKUP-FLOW` (`2026-12-17`) belum dicatat ke `docs/reports/` dan `testing.md` / `release.md`.
- Bukti: Observasi visual Production (`5c0941a0`) & log kegagalan GitHub Actions `50089002832`.
- Penyebab: `<select>` tanpa `py-[13px]`, urutan `waitForResponse` vs `login()` redirect di E2E, serta belum dibuatnya laporan UAT.

## Perubahan

- `apps/web/src/components/ui/atoms/Select.tsx` + `apps/web/src/components/ui/atoms/__tests__/Select.test.tsx`: tambah `py-[13px]` sebagai default padding vertikal untuk kotak `44px` (tetap dioverride `py-0` oleh `twMerge`).
- `apps/web/e2e/specs/browser-coverage-folders-reports.spec.ts`: pindahkan `waitForResponse('/leader/pipeline')` sesudah `login(page, leaderAdmin.email)` dan tambahkan `await page.goto('about:blank')` sebelum `clearCookies()`.
- `apps/web/e2e/specs/bug-sources.spec.ts`, `owner-only-admin-role.spec.ts`, `read-only-affordance.spec.ts`: tambahkan `await page.goto('about:blank')` sebelum `clearCookies()`.
- `docs/reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md`, `docs/features/FEAT-PO-CLICKUP-FLOW/{testing.md,release.md}`: catat hasil UAT E4 (G6 tetap menunggu Owner/PO).
- `docs/plans/quick/UI-E2E-SELECT-AND-SPEC-STABILITY.md`: Quick Card `SDLC-002`.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | ------------------------------- | -------------------- |
| AC-1 `Select` `py-[13px]` dapat dioverride bersih dengan `py-0` | E2 | `Select.test.tsx` + `tsc --noEmit` + `theme:check` |
| AC-2 Spec E2E `H05 K07` & 4 `clearCookies` bebas race redirect | E4 | CI GitHub Actions `verify` & `e2e` pada PR |
| AC-3 Dokumentasi & laporan UAT lolos governance | E2 | `npm run docs:check` & `npm run docs:completeness` |

## Approval Window

- Task / baseline: UI-E2E-SELECT-AND-SPEC-STABILITY @ `origin/main` (`8408c10f`)
- Path yang diizinkan: `apps/web/src/components/ui/atoms/Select.tsx`, `apps/web/src/components/ui/atoms/__tests__/Select.test.tsx`, `apps/web/e2e/specs/{browser-coverage-folders-reports,bug-sources,owner-only-admin-role,read-only-affordance}.spec.ts`, `docs/reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md`, `docs/features/FEAT-PO-CLICKUP-FLOW/{testing,release}.md`, `docs/plans/quick/UI-E2E-SELECT-AND-SPEC-STABILITY.md`
- Urutan aksi: edit → test & docs checks → commit → PR → auto-merge (Tier 1)
- Masa berlaku dan stop condition: Selesai untuk PR Paket A; berhenti jika ada test, docs check, atau CI `verify`/`e2e` gagal.

**Disetujui:** Owner (user), 2026-12-17 ("jalankan rekomendasi kamu")

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix apps/web run typecheck` — exit 0 — pass (0 errors)
  - `npm --prefix apps/web run test -- --run src/components/ui/atoms/__tests__/Select.test.tsx src/components/ui/organisms/taskDetail/__tests__/FeaturePropertiesBar.test.tsx src/components/ui/organisms/taskHub/__tests__/TaskHubControlsBar.test.tsx` — exit 0 — 3 files, 8 passed, 0 failed
  - `npm run lint` — exit 0 — 0 errors, 15 pre-existing warnings
  - `npm run theme:check` — exit 0 — `Theme coverage check passed.`
  - `npm run docs:check` — exit 0 — `Documentation governance passed.` (12/12 tests)
  - `npm run docs:completeness` — exit 0 — `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `npm run build:web` — exit 0 — built in 4.92s
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`).
- Gap: Verifikasi E2E penuh di Playwright PostgreSQL berjalan di CI GitHub Actions PR; UAT peran PO di `/work?tab=overview` (`Feature Prioritas Aktif`) dicatat sebagai gap peran di laporan UAT.
