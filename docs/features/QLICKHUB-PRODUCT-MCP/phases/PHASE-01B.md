# QLICKHUB-PRODUCT-MCP — Build Phase P1b (Resource Server `/mcp`, RFC 9728, & 4 Read Tools)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `385a06dd` (pasca `PR #190` / `P1a` + `PR #191`)
**Worktree & Branch:** `.worktrees/wt-mcp-p1b-read` · `feat/mcp-p1b-read`
**WRA:** 7/16 (`Ready` — dalam batas `<= 8/16` G3 Breakdown)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P1b

- **Persetujuan Owner:** `setuju` (2026-12-16) terhadap Approval Window slice `P1b`, termasuk penambahan dependensi `@modelcontextprotocol/server`, `@modelcontextprotocol/node`, dan devDependency `@modelcontextprotocol/client` (`§2A.A.1`).
- **Ruang lingkup:**
  1. Ekspor `McpResourceRuntime` (`resourceUrl`, `issuerUrl`, `verifier`) dari `mcpAuthServer.ts` (`app.locals.mcpResourceRuntime`).
  2. `mcpTokenVerifier.ts` (`principalOf`, `toSdkTokenVerifier` ke `OAuthError(InvalidToken)`, tanpa backdoor token statis).
  3. `mcpRoutes.ts` (`createMcpRouter`): metadata RFC 9728 (`GET /.well-known/oauth-protected-resource/mcp` & alias `/.well-known/oauth-protected-resource`), endpoint `ALL /mcp` stateless (`createMcpHandler(..., { legacy: 'stateless', responseMode: 'json' })` + `toNodeHandler`), `mcpApiRateLimiter`, serta `verifyBearerToken` (scope wajib `mcp`, `401 invalid_token` / `403 insufficient_scope`); tetap passthrough (`404`) saat `MCP_OAUTH_ENABLED=false`.
  4. `mcpServerFactory.ts` (`buildMcpServer`): 4 tool read-only v1 (`get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, `list_my_planner_workspaces` terfilter `K4` untuk role aktif non-arsip `owner`/`admin`/`po`) dengan otorisasi penuh di service/model PostgreSQL.
  5. Wiring Express (`app.ts` sebelum `enforceTrustedOrigin`), `vercelHandler.ts` (`/.well-known/oauth-protected-resource/`), dan `vercel.json` (`/mcp`, `/.well-known/oauth-protected-resource{,/:path*}`).
- **Di luar ruang lingkup:** migrasi DB baru (0 migrasi), tool grooming/publish/write `P2`/`P3`/`P6`, aktivasi env var Production `MCP_OAUTH_ENABLED=true`, penutupan `.worktrees/wt-mcp-spike-harden` / branch `codex/prd-mermaid-studio`, serta label `owner-approved` atau merge langsung ke `main`.

## Deviasi atau Catatan Implementasi

- Endpoint statis `'/.well-known/oauth-protected-resource/mcp'`, `'/.well-known/oauth-protected-resource'`, dan `'/mcp'` dideklarasikan sebagai literal pada `router.get`/`router.all` agar kompatibel penuh dengan scanner statis `docsys` (`DOC-006`), dengan fallback dinamis pada `router.use` hanya untuk path `MCP_OAUTH_RESOURCE_URL` non-default di test unit terisolasi.
- Cleanup `mcpOAuthPostgresIntegration.test.ts` dipersempit agar hanya menghapus baris `mcp_oauth_store` miliknya sendiri (bukan `DELETE` global) sehingga eksekusi paralel `node --test` bersama `mcpP1bToolsPostgresIntegration.test.ts` tetap deterministik.

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** `get_my_workspaces` dan `list_my_planner_workspaces` memanggil `workspaceService.getUserWorkspaces(userId)` + `isPlanner` (`policies/shared.ts`); `get_my_work_queue` memanggil `workQueueService.getRoleAwareQueue(workspaceId, userId)`; rate limit `/mcp` memakai ulang `mcpApiRateLimiter` (`PostgresRateLimiter` + `DistributedRateLimitStore`); adapter `mcpTokenVerifier.ts` memetakan error domain ke `OAuthError(InvalidToken)`.
- **Duplicate / overlap:** Tidak ada kalkulasi peran atau membership paralel di `mcpServerFactory.ts`; seluruh membership non-expired (`WorkspaceMemberModel.defaultScope`), status arsip, dan queue dihitung oleh service/model kanonis. Static literals + fallback `router.use` di `mcpRoutes.ts` mengikuti pola identik `mcpOAuthRoutes.ts` untuk kompatibilitas `docsys`.
- **Obsolete / unused code:** Menghapus import `QueryTypes` yang tidak terpakai sebelum final check; tidak menyentuh kode legacy di `.worktrees/wt-mcp-spike-harden` maupun working tree `codex/prd-mermaid-studio`.
- **Tests & documentation:** `mcpP1bUnit.test.ts` (`4/4` unit tests) + `mcpP1bToolsPostgresIntegration.test.ts` (`4/4` PostgreSQL integration tests termasuk klien `@modelcontextprotocol/client` era 2025 & `2026-07-28`); `contracts.md`, `README.md`, `breakdown.md`, `testing.md`, `TODO.md`, dan laporan `QLICKHUB_MCP_P1B_READ_2026-12-16.md` diperbarui serentak (`0 baru` di `docs:completeness`).

## Verifikasi Slice P1b

- `NODE_ENV=test node --test apps/api/dist/modules/mcp/__tests__/*.test.js` — `24 passed, 0 failed, 0 skipped` (`5 suites`, termasuk `mcpOAuthUnit`, `mcpP1bUnit`, `mcpOAuthPostgresIntegration`, `mcpP1bToolsPostgresIntegration`).
- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` 1877 modul).
- `npm run validate` — lulus (`docs:check` 12/12, `docsys:test`, `docs:completeness` 73 baseline / 0 baru, `eslint` 0 error / 15 warning web pra-ada, `typecheck`, `sdlc:test`, `tier:test`, `theme:check`, `migrations:prod:test`).
- `npm --prefix packages/contracts run test` — `111 passed, 0 failed, 0 skipped` (`28 suites`).
- `npm --prefix apps/web run test` — `178 passed (178)` file, `1031 passed (1031)` test.
- `npm --prefix apps/api run test:integration` — `834 passed, 0 failed, 0 skipped` (`172 suites`, PostgreSQL disposable `qa_management_test`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)` (0 migrasi baru pada `P1b`).
- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `vercel.json`, auto-merge `--auto --merge`, menunggu `CI/verify` + label `owner-approved` dari Owner).
