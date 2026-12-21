# QUICK — BE-MODULAR-BUGS-DRY Pemecahan bugService ke internal dan pembersihan sisa klon/any (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 1 (facade `bugService` tetap identik bagi seluruh pemanggil; pembersihan `formatEvidenceManifest` & `requirementService`), Validasi: 2 (PostgreSQL integration test + validate/lint/typecheck/build), Lapisan: 1 (internal modul backend `bugs`, `testManagement` formatter, `requirements`); Kejelasan/Data/Authorization/Contract/Eksternal: 0.

## Problem

- Gejala: `apps/api/src/modules/bugs/bugService.ts` menumpuk 2.278 baris dalam satu berkas, masih menyisakan 1 klon mapping 13 baris (`TestResultEvidenceManifest`) dengan `testManagementService.ts`, dan `requirementService.ts` masih memiliki 1 `any` tersisa di seluruh produksi API.
- Bukti: `bugService.ts:488-500` vs `testManagementService.ts:348-360` (`clones_and_smells.mjs`); `requirementService.ts:185` (`links.map((l: any) => ...)`).
- Penyebab: Modul `bugs` belum dipecah mengikuti pola `modules/tasks/internal/` & `modules/workspaces/internal/`, serta helper `formatEvidenceManifest` belum diekspor bersama di `testRunFormatter.ts`.

## Perubahan

- File/path: `docs/plans/quick/BE-MODULAR-BUGS-DRY.md`, `apps/api/src/modules/bugs/bugService.ts`, `apps/api/src/modules/bugs/internal/*.ts` (baru), `apps/api/src/modules/testManagement/testRunFormatter.ts`, `apps/api/src/modules/testManagement/testManagementService.ts` (pemakaian `formatEvidenceManifest`), `apps/api/src/modules/requirements/requirementService.ts`.
- Bukan scope: Tidak mengubah jalur Tier 2 (`policies/**`, `modules/mcp/**`, `modules/auth/**`, `http/middleware/**`), tidak mengubah import eksternal pemanggil `bugService`, tidak mengubah kontrak `@qlick/contracts`, perilaku RBAC, atau skema DB; pemecahan `testManagementService.ts` dijadwalkan di Tahap 2B terpisah.

## Acceptance Criteria → bukti

| AC | Bukti yang dibutuhkan (E-level) | Perintah / observasi |
| --- | --- | --- |
| AC-1 Zero klon fungsi/manifest dan zero `any` di `apps/api/src` | E1 / E2 | Audit `clones_and_smells.mjs` & `analyze_api.mjs` (0 klon, 0 `any`) |
| AC-2 `bugService` terpecah ke `bugs/internal/` tanpa mengubah facade/perilaku API | E1 / E2 | `npm run validate` (`lint`, `typecheck`, `docs:check`) & `npm --prefix apps/api run build` |
| AC-3 Alur Bug, Retest, Ticket, WorkQueue, MCP Bug & TestManagement bebas regresi | E3 | `rm -rf apps/api/dist && npm --prefix apps/api run test:integration` pada PostgreSQL `qa_management_test` |
| AC-4 Kepatuhan SDLC Quick Card & Tier 1 | E2 | `npm run sdlc:check -- --base origin/main`, `quality:check`, dan `checkTier` (`Tier 1`) |

## Approval Window

- Task / baseline: BE-MODULAR-BUGS-DRY @ `1c8d7044` (worktree `.worktrees/wt-be-modular-bugs`, branch `refactor/be-modular-bugs-dry`)
- Path yang diizinkan: file pada bagian Perubahan di atas.
- Urutan aksi: Quick Card → pecah `bugs/internal/*` & rapikan klon/`any` → `validate`, `quality:test`, `build`, `test:integration`, `sdlc:check`, `quality:check`, `checkTier` → update `## Hasil` → commit → push → PR Tier 1 + auto-merge → hapus worktree sementara.
- Masa berlaku dan stop condition: sesi ini; berhenti bila menyentuh jalur Tier 2, mematahkan tes integrasi PostgreSQL, atau memaksa perubahan kontrak/perilaku.

**Disetujui:** Owner (`oneilreyand`), 2026-12-21, pesan user: "setuju"

## Hasil

- Struktur akhir modul:
  - `apps/api/src/modules/bugs/bugService.ts` diringkas dari `2.278` baris menjadi facade `173` baris (kontrak publik `export const bugService = new BugService()` tidak berubah) dan dipecah ke `apps/api/src/modules/bugs/internal/`: `bugFormatters.ts` (`358` baris), `bugValidation.ts` (`187` baris), `bugQueries.ts` (`293` baris), `bugRetest.ts` (`782` baris), `bugMutations.ts` (`698` baris).
  - `formatEvidenceManifest` diekspor bersama di `apps/api/src/modules/testManagement/testRunFormatter.ts` (`88` baris) dan dipakai ulang oleh `bugRetest.ts` serta `testManagementService.ts` (`2.440` baris).
  - Sisa `explicit any` terakhir di `apps/api/src/modules/requirements/requirementService.ts` (`812` baris, baris 185) dihapus.
- Perintah — exit code — pass/fail/skip:
  - Audit AST `clones_and_smells.mjs` pada worktree: `0` klon `formatEvidenceManifest`, `0` `explicit any` di seluruh `apps/api/src` (catatan: tersisa 1 kesamaan 14 baris pra-eksisting antara `bugRetest.ts:480-495` dan `testManagementService.ts:1619-1634` untuk Tahap 2B saat `testManagementService.ts` dipecah).
  - `npm --prefix packages/contracts run build`, `npm --prefix apps/api run build`, `npm run validate` (dijalankan ulang pasca edit final docs/check), `npm run quality:test`, `npm run sdlc:check -- --base origin/main`, `npm run quality:check -- --base origin/main`, `node scripts/checkTier.mjs` — dijalankan dan lulus (`exit 0`).
  - Uji integrasi PostgreSQL terfokus (`NODE_ENV=test node --test --test-concurrency=2` untuk `bugs`, `testManagement`, `requirementApiIntegration`, `tickets`, `workQueue`) — `exit 0` (`143/143 pass`, `22 suites`).
  - `NODE_ENV=test node --test` untuk `dataApiLockdownMigration.test.js` + `mcpP11*.test.js` — `exit 0` (`7/7 pass`, `3 suites`); `requirementCodeMigrationIntegration.test.js` standalone — `exit 0` (`2/2 pass`); `dataApiLockdownMigration.test.js` + `lazySdkImports.test.js` standalone — `exit 0` (`5/5 pass`).
  - Suite paralel penuh `rm -rf apps/api/dist && npm --prefix apps/api run test:integration` pada PostgreSQL `qa_management_test` — `exit 1` (`919/921 pass`, `201 suites`): seluruh paket Bug, Retest, TestManagement, Tickets, WorkQueue, dan MCP lulus; 2 kegagalan di luar scope PR saat eksekusi paralel lokal adalah `requirementCodeMigrationIntegration.test.js` (`deadlock detected` pada `DROP TABLE requirement_code_renames` ketika berjalan bersamaan dengan suite lain) dan `lazySdkImports.test.js` (lulus `3/3` saat dijalankan terpisah).
- PR dan tier: Tier 1 (`matchTier2` = `[]`), dibuka menuju `main` dengan auto-merge (`AI-020`).
- Gap: `0` regresi pada modul terdampak; verifikasi CI PostgreSQL bersih berjalan pada PR. Pemecahan `testManagementService.ts` (`2.440` baris) ditangani terpisah pada Tahap 2B.
