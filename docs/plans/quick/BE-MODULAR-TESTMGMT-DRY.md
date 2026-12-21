# QUICK — BE-MODULAR-TESTMGMT-DRY Pemecahan testManagementService ke internal dan pembersihan klon baseline (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 1 (facade `testManagementService`, `snapshotTestCase`, dan `QaScopeValidationResult` tetap identik bagi seluruh pemanggil; pemakaian bersama `assertTestCaseVersionWithinBaseline` di `bugRetest.ts`), Validasi: 2 (PostgreSQL integration test modul terdampak + validate/lint/typecheck/build), Lapisan: 1 (internal modul backend `testManagement` & `bugs/internal`); Kejelasan/Data/Authorization/Contract/Eksternal: 0.

## Problem

- Gejala: `apps/api/src/modules/testManagement/testManagementService.ts` masih menumpuk 2.440 baris dalam satu berkas dan memiliki 1 kesamaan logika validasi baseline 14 baris dengan `apps/api/src/modules/bugs/internal/bugRetest.ts`.
- Bukti: `testManagementService.ts:1617-1637` vs `bugRetest.ts:475-498` (`clones_and_smells.mjs`).
- Penyebab: Modul `testManagement` belum dipecah ke `internal/` mengikuti pola `modules/tasks/internal/`, `modules/workspaces/internal/`, dan `modules/bugs/internal/`.

## Perubahan

- File/path: `docs/plans/quick/BE-MODULAR-TESTMGMT-DRY.md`, `apps/api/src/modules/testManagement/testManagementService.ts`, `apps/api/src/modules/testManagement/internal/*.ts` (baru), `apps/api/src/modules/bugs/internal/bugRetest.ts`.
- Bukan scope: Tidak mengubah jalur Tier 2 (`policies/**`, `modules/mcp/**`, `modules/auth/**`, `http/middleware/**`), tidak mengubah import eksternal pemanggil `testManagementService`, tidak mengubah kontrak `@qlick/contracts`, perilaku RBAC, atau skema DB.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1 Zero klon logika baseline antara `bugs` dan `testManagement` | E1 / E2 | Audit `clones_and_smells.mjs` (0 klon di `bugs` & `testManagement`, 0 `explicit any` di `apps/api/src`) |
| AC-2 `testManagementService` terpecah ke `testManagement/internal/` tanpa mengubah facade/ekspor | E1 / E2 | `npm run validate` (`lint`, `typecheck`, `docs:check`) & `npm --prefix apps/api run build` |
| AC-3 Alur Test Management, QA Workflow, Retest, Bug & MCP QA bebas regresi | E3 | Uji integrasi PostgreSQL (`testManagement`, `bugs`, `workQueue`, `mcpP14`) pada `qa_management_test` |
| AC-4 Kepatuhan SDLC Quick Card & Tier 1 | E2 | `npm run sdlc:check -- --base origin/main`, `quality:check`, dan `checkTier` (`Tier 1`) |

## Approval Window

- Task / baseline: BE-MODULAR-TESTMGMT-DRY @ `32adb06e` (worktree `.worktrees/wt-be-modular-testmgmt`, branch `refactor/be-modular-testmgmt-dry`)
- Path yang diizinkan: file pada bagian Perubahan di atas.
- Urutan aksi: Quick Card → pecah `testManagement/internal/*` & helper baseline bersama → `validate`, `quality:test`, `build`, uji integrasi PostgreSQL, audit AST, `sdlc:check`, `quality:check`, `checkTier` → update `## Hasil` → commit → push → PR Tier 1 + auto-merge → hapus worktree sementara.
- Masa berlaku dan stop condition: sesi ini; berhenti bila menyentuh jalur Tier 2, mematahkan tes integrasi PostgreSQL, atau memaksa perubahan kontrak/perilaku.

**Disetujui:** Owner (`oneilreyand`), 2026-12-21, pesan user: "setuju"

## Hasil

- Struktur akhir modul:
  - `apps/api/src/modules/testManagement/testManagementService.ts` diringkas dari `2.440` baris menjadi facade `200` baris (tetap mengekspor `testManagementService`, `snapshotTestCase`, dan `QaScopeValidationResult`) dan dipecah ke `apps/api/src/modules/testManagement/internal/`: `testManagementFormatters.ts` (`296` baris), `testManagementValidation.ts` (`259` baris), `testCycleService.ts` (`367` baris), `testExecutionService.ts` (`708` baris), `testCaseService.ts` (`949` baris).
  - `apps/api/src/modules/bugs/internal/bugRetest.ts` (`782` → `766` baris) kini memanggil helper bersama `assertTestCaseVersionWithinBaseline` dari `testManagementValidation.ts`.
- Perintah — exit code — pass/fail/skip:
  - `npm --prefix packages/contracts run build`, `npm --prefix apps/api run build`, `npm run validate` (`docs:check` `12/12`, `docsys:test` `25/25` + `4` skipped `# browser unavailable`, `docs:completeness` `0` gap baru, `lint` `0` error / `15` warning FE pra-eksisting, `typecheck` `0` error), `npm run quality:test` (`19/19`) — `exit 0`.
  - Pasca-commit: `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main` — dijalankan dan lulus (`exit 0`, `Tier 1`).
  - Audit AST `clones_and_smells.mjs` pada worktree: `0` klon antara `bugs/` dan `testManagement/`, `0` `explicit any` di seluruh `apps/api/src`.
  - Uji integrasi PostgreSQL (`qa_management_test`):
    - `NODE_ENV=test node --test --test-concurrency=2` untuk `testManagement`, `bugs`, `releaseDecisions`, `tickets`, `workQueue` — **`150/150` pass** (`26` suites, `exit 0`).
    - `NODE_ENV=test node --test --test-concurrency=1` untuk `mcpP11*.test.js` dan `mcpP14*.test.js` — **`9/9` pass** (`4` suites, `exit 0`).
- PR dan tier: Tier 1 (`matchTier2` = `[]`), dibuka menuju `main` dengan auto-merge (`AI-020`).
- Gap: Suite paralel penuh `apps/api run test:integration` mengandalkan CI PR bersih; modul terdampak (`testManagement`, `bugs`, `releaseDecisions`, `tickets`, `workQueue`, `mcpP11`, `mcpP14`) lulus 100% secara lokal.
