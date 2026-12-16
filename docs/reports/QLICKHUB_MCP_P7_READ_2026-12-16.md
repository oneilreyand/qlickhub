# QLICKHUB_MCP_P7_READ — Laporan Slice P7 (18 Tool Read-Only v2 Semua Role, Leader, & Filter `tools/list`)

**Tanggal:** 2026-12-16  
**Task ID:** `QLICKHUB-PRODUCT-MCP-P7`  
**Worktree / Branch:** `.worktrees/wt-mcp-p7-read` · `feat/mcp-p7-read` (baseline `origin/main` @ `ca02ebd6`)  
**Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-043`, `ADR-049`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`  
**Tier PR:** **Tier 2** (`apps/api/src/modules/mcp/**`, `apps/api/src/modules/requirements/**`, `packages/contracts/**`, `quality/**`) — menunggu `CI/verify` + label `owner-approved` dari Owner.

## 1. Ringkasan Perubahan

Atas persetujuan Owner (`ok jalankan`, 2026-12-16) untuk menjalankan Slice `P7` Opsi 1 (seluruh 18 tool read-only `v2` dalam 1 slice, WRA 6/16 `Ready`, `0` migrasi DB, `0` perubahan UI):

1. **Kontrak Zod & Matriks `K4` (`packages/contracts`):**
   - Menambahkan [mcpRead.ts](../../packages/contracts/src/mcpRead.ts) berisi seluruh skema input/output `v2` serta `deriveMcpRoleCapabilities` untuk memetakan union peran aktif non-arsip (`owner`, `admin`, `po`, `dev`, `qa`) dan mengecualikan `support`-only dari pendaftaran tool Domain/Leader.
   - Mengekspor kontrak dari [index.ts](../../packages/contracts/src/index.ts) dan menambahkan unit test [mcpRead.test.ts](../../packages/contracts/src/mcpRead.test.ts) ke [package.json](../../packages/contracts/package.json).
2. **Backend Service, Guard Keamanan & Registrasi Tool (`apps/api`):**
   - Mengekstrak helper `parseOrBadRequest` ke [mcpValidation.ts](../../apps/api/src/modules/mcp/mcpValidation.ts) untuk dipakai ulang oleh [mcpGroomingService.ts](../../apps/api/src/modules/mcp/mcpGroomingService.ts) dan [mcpReadService.ts](../../apps/api/src/modules/mcp/mcpReadService.ts).
   - Menambahkan `listTaskRequirementsWithCriteria` di [requirementService.ts](../../apps/api/src/modules/requirements/requirementService.ts) dengan pemuatan Acceptance Criteria terbatch yang memakai ulang `formatLink` dan `formatAcceptanceCriterion`.
   - Mengimplementasikan 18 handler read-only di [mcpReadService.ts](../../apps/api/src/modules/mcp/mcpReadService.ts) dengan `assertTaskReadable` (`requireActiveMember` non-`support` + `assertTaskAccessForActor` `ADR-043`) serta `requireLeaderScope` (`owner`/`admin` Workspace non-arsip, melempar `FORBIDDEN:` alih-alih respons kosong bagi PO/Dev/QA atau `workspaceIds` tidak berhak).
   - Mendaftarkan 18 tool `v2` (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`) secara terfilter `K4` melalui [mcpReadToolRegistrations.ts](../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts) dan [mcpServerFactory.ts](../../apps/api/src/modules/mcp/mcpServerFactory.ts).
3. **Pengujian & Dokumentasi:**
   - Menulis unit test [mcpP7Unit.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP7Unit.test.ts), integration test PostgreSQL [mcpP7ReadPostgresIntegration.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts), serta memperbarui ekspektasi `tools/list` di [mcpP1bToolsPostgresIntegration.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts) (`owner` = 23 tool, `dev` = 13 tool, nol tool `K6`).
   - Memperbarui dokumentasi Feature (`README.md`, `breakdown.md`, `contracts.md`, `testing.md`, `phases/PHASE-07.md`), `TODO.md`, dan manifest kualitas [QLICKHUB-PRODUCT-MCP-P7.json](../../quality/manifests/QLICKHUB-PRODUCT-MCP-P7.json).

## 2. Verifikasi Penuh

Seluruh verifikasi dijalankan pada worktree `.worktrees/wt-mcp-p7-read` (`feat/mcp-p7-read` @ baseline `ca02ebd6`) tanpa perubahan skema DB (`0` migrasi):

- **Contracts (`npm --prefix packages/contracts run test`):** `120 passed, 0 failed, 0 skipped` (`30 suites`), termasuk unit test [mcpRead.test.ts](../../packages/contracts/src/mcpRead.test.ts).
- **Build (`npm run build`):** lulus untuk `@qlick/contracts`, `@qlick/api`, dan `@qlick/web` (`1879` modul `built in 3.49s`).
- **Validasi & Governance (`npm run validate`):** lulus — `docs:check` (`12/12`), `docsys:test` (`25 pass, 0 fail, 4 skipped` karena browser tidak tersedia), `docs:completeness` (`70` gap baseline / `0` baru / `0` sudah beres), `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0` error / `15` warning web pra-eksisting), dan `typecheck` (seluruh workspace).
- **Quality & Production Migration (`npm run quality:test`, `npm run quality:check`, `npm run migrations:prod:check`):** `quality:test` `19/19` lulus; `quality:check` memeriksa `21 changed file(s)` (`Quality evidence coverage is complete`); Production up to date pada migrasi `20261215000108-create-mcp-oauth-store.cjs`.
- **Frontend (`npm --prefix apps/web run test`):** `Test Files 180 passed (180)`, `Tests 1042 passed (1042)`.
- **Backend & PostgreSQL Integration (`npm --prefix apps/api run test:integration`):** `861 passed, 0 failed, 0 skipped` (`181 suites`), termasuk [mcpP7Unit.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP7Unit.test.ts) (`2/2`), [mcpP7ReadPostgresIntegration.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts) (`5/5`), [mcpP1bToolsPostgresIntegration.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts) (`4/4`, menegaskan `23` tool `owner` & `13` tool `dev` tanpa tool `K6`), dan seluruh test MCP `P1a`–`P6`.
- **Post-edit doc check:** `npm run validate` & `npm run quality:check` dijalankan ulang setelah pembaruan laporan akhir ini sebelum commit/PR Tier 2.
