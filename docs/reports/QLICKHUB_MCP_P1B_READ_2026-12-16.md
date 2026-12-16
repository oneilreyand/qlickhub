# Laporan Implementasi QLICKHUB-PRODUCT-MCP Slice P1b (Resource Server `/mcp`, RFC 9728, & 4 Read Tools)

## Task

QLICKHUB-PRODUCT-MCP Slice `P1b`: membangun resource server Streamable HTTP `/mcp` stateless, metadata Protected Resource RFC 9728 (`/.well-known/oauth-protected-resource{/mcp}`), dan 4 tool baca v1 (`get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, serta `list_my_planner_workspaces` terfilter role `K4`), terhubung ke runtime OAuth 2.1 `P1a` di balik flag default `MCP_OAUTH_ENABLED=false` tanpa migrasi DB baru.

## Outcome

Resource server MCP `/mcp` siap digabung lewat PR **Tier 2** menuju `main` tanpa mengaktifkan endpoint di Production sebelum `P2`–`P3` dan env var Vercel `MCP_OAUTH_*` disetel:

- `createMcpRouter` (`apps/api/src/modules/mcp/mcpRoutes.ts`) menyajikan `GET /.well-known/oauth-protected-resource/mcp` + `GET /.well-known/oauth-protected-resource` dan menangani `ALL /mcp` dengan rate limiter PostgreSQL terdistribusi (`mcpApiRateLimiter`), validasi Bearer token OAuth 2.1 (`verifyBearerToken` untuk `MCP_OAUTH_RESOURCE_URL` & scope `mcp`, RFC 6750 `401 invalid_token` / `403 insufficient_scope`), serta `createMcpHandler(..., { legacy: 'stateless', responseMode: 'json' })` + `toNodeHandler` (lulus klien protokol 2025 `legacy` dan `2026-07-28`). Ketika `MCP_OAUTH_ENABLED=false`, seluruh rute melewati (`next()`) ke `404`.
- `buildMcpServer` (`apps/api/src/modules/mcp/mcpServerFactory.ts`) membuat server stateless per request yang terikat ke `principalOf(ctx.authInfo)` (`mcpTokenVerifier.ts`) tanpa token statis:
  - `get_my_profile` — membaca `{ id, name, email }` dari `UserModel.findByPk(userId)` di PostgreSQL.
  - `list_my_workspaces` — memanggil `workspaceService.getUserWorkspaces(userId)` (membership aktif non-expired via `WorkspaceMemberModel.defaultScope`).
  - `get_my_work_queue` — validasi UUID (`fromJsonSchema` + `UUID_REGEX`) lalu memanggil `workQueueService.getRoleAwareQueue(workspaceId, userId)` (`requireActiveMember`, menolak nonmember dengan `FORBIDDEN:` tanpa membocorkan nama Workspace).
  - `list_my_planner_workspaces` — hanya didaftarkan di `tools/list` (`K4`) jika user memiliki membership aktif non-arsip dengan `isPlanner(ws.myRole)` (`owner`, `admin`, `po`). Perubahan role maupun penghapusan anggota di PostgreSQL langsung tercermin pada pemanggilan MCP berikutnya tanpa penerbitan ulang token.
- Wiring Vercel & Express (`app.ts`, `vercelHandler.ts`, `vercel.json`) meneruskan `/mcp`, `/.well-known/oauth-protected-resource`, dan `/.well-known/oauth-protected-resource/:path*` secara utuh.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build (slice `P1b`, bagian G3 Breakdown yang disetujui Owner), Feature Folder [`docs/features/QLICKHUB-PRODUCT-MCP/`](../features/QLICKHUB-PRODUCT-MCP/README.md) · [`PHASE-01B.md`](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-01B.md).
- **Work Readiness Assessment:** `7/16`, `Ready` (dalam batas `<= 8/16` per G3 Breakdown; 0 migrasi baru).
- **User plan approval:** Owner menyetujui rencana & Approval Window `P1b` (`setuju`, 2026-12-16) termasuk penambahan dependensi `@modelcontextprotocol/server`, `@modelcontextprotocol/node`, dan devDependency `@modelcontextprotocol/client` (`§2A.A.1`).
- **Approval Window / high-risk decisions:** Baseline `origin/main` @ `385a06dd` (pasca `PR #190` / `P1a` + `PR #191`); worktree bersih `.worktrees/wt-mcp-p1b-read` (`feat/mcp-p1b-read`); dibatasi pada resource server `/mcp` read-only + 4 tool baca, tetap di balik `MCP_OAUTH_ENABLED=false`; di luar cakupan: migrasi DB, tool write/grooming `P2`/`P3`/`P6`, env Production Vercel, serta penutupan worktree lama `.worktrees/wt-mcp-spike-harden` / `codex/prd-mermaid-studio`.
- **Agent capability and access:** Executor dapat mengompilasi monorepo, menjalankan Vitest, Node test runner, `docs:check`, `docs:completeness`, `quality:check`, `sdlc:check`, `migrations:prod:check`, dan suite PostgreSQL `qa_management_test` lokal (`834/834`), serta tidak mengubah DB/env Production maupun menambahkan label `owner-approved` (`AI-020`). UAT client OAuth eksternal nyata (`Claude Web/Desktop`, `Codex`, `Antigravity` terhadap Production) dijadwalkan di slice `P4/P5` pasca tool `P2`/`P3`.
- **AC-to-evidence matrix:**

| Acceptance Criterion                                                          | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                                                                                                                                | Verification status |
| ----------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| AC-1.1 Token OAuth scope `mcp`, audience `/mcp`, pencabutan, flag default off | E3 / E3 (sisa E4 UAT P4/P5)                | `mcpP1bUnit` (4/4: `404` disabled, `401 invalid_token`, `403 insufficient_scope`, RFC 9728, `429`) & `mcpP1bToolsPostgresIntegration` (revoke + `SP-4` `AuthSessionModel`) pada PostgreSQL `qa_management_test` | Accepted with gaps  |
| AC-1.2 Dua Workspace, nonmember, expired, role downgrade live, `K4`           | E3 / E3 (sisa E4 UAT P4/P5)                | `mcpP1bToolsPostgresIntegration` (4/4): Owner vs Dev (`K4` + archived exclusion, nonmember `FORBIDDEN`, expired membership excluded, live PO->Dev downgrade & destroy, protokol 2025 + `2026-07-28`)            | Accepted with gaps  |
| SP-4 Web auth isolation & `MCP_OAUTH_ENABLED=false` guard                     | E3 / E3                                    | `mcpP1bToolsPostgresIntegration` (`AuthSessionModel.count` unchanged) & `mcpP1bUnit` (`/mcp` + `.well-known` return `404` by default)                                                                           | Accepted            |
| `AUTH-001` / `CONTRACT-001` Endpoint & input validation                       | E2–E3 / E3                                 | `npm run docs:completeness` (`0 baru`), `typecheck`, `fromJsonSchema` + `UUID_REGEX` pada `get_my_work_queue`                                                                                                   | Accepted            |

- **Evidence outcomes:** Seluruh test unit & PostgreSQL integration lokal (`24/24` MCP tests + `834/834` full backend suite), `contracts` (`111/111`), `web` (`1031/1031`), `build`, `validate`, dan `migrations:prod:check` lulus tanpa fail/skip. Satu gap teridentifikasi jujur: verifikasi E4 di klien nyata menunggu slice `P2`–`P4/P5` dan aktivasi `MCP_OAUTH_ENABLED=true`.
- **Change Impact Map:** Module (`apps/api/src/modules/mcp/**`, `apps/api/package.json`) + boundary wiring (`apps/api/src/app.ts`, `apps/api/src/http/vercelHandler.ts`, `vercel.json`). Tidak mengubah schema PostgreSQL (`0` migrasi), tidak mengubah endpoint `/v1/*` yang ada, dan tidak mengubah UI `apps/web/src`.
- **Decision Snapshot:** Mengikuti keputusan Accepted G1–G3 (`ADR-051`, `ADR-052`, stateless `createMcpHandler` + `toNodeHandler`, filter `K4` di `buildMcpServer`). Menambahkan route literal statis pada `router.get`/`router.all` plus fallback `router.use` non-default agar scanner `docsys` mengindeks rute tanpa dynamic expression error; rollback aman cukup dengan mempertahankan `MCP_OAUTH_ENABLED=false` atau revert PR.
- **Agent handoff and independent verification:** Baseline `385a06dd` -> PR **Tier 2** terhadap `origin/main` (auto-merge diaktifkan via `gh pr merge --auto --merge`, menunggu `CI/verify` dan label `owner-approved` dari Owner).
- **Quality review:**
  - _Scope & method:_ Audit statis diff `P1b`, pemeriksaan linter/typecheck/docsys, dan eksekusi test E2–E3.
  - _Reuse & DRY:_ Memakai ulang `workspaceService.getUserWorkspaces`, `workQueueService.getRoleAwareQueue`, `isPlanner`, `mcpApiRateLimiter`, dan `OAuthError`; _resolved_.
  - _Duplicate / overlap:_ Tidak ada duplikasi aturan RBAC atau kalkulasi queue di modul MCP; _none found_.
  - _Obsolete / unused code:_ Menghapus import `QueryTypes` yang tidak terpakai pada `mcpP1bToolsPostgresIntegration.test.ts`; cleanup `mcpOAuthPostgresIntegration.test.ts` dipersempit agar aman saat `node --test` paralel; _resolved_.
  - _Boundary & best-practice:_ `principalOf` tidak menerima fallback token statis atau `userId` dari argumen tool; error tak terduga disanitasi ke `INTERNAL: Request failed.`; _resolved_.
  - _Regression evidence:_ Penuh (`834/834` API, `111/111` contracts, `1031/1031` web); _resolved_.
- **Cross-layer quality gates:** Data access hanya melewati service/model berindeks yang sudah ada (tanpa migrasi/tabel/query baru); tidak ada perubahan UI (`apps/web/src` tidak tersentuh); tidak ada perubahan modul AI (`AI-001` tidak berubah di `P1b`).

## Source of truth and impact

- **Applicable SSoT:** [`docs/1_ARCHITECTURE.md`](../1_ARCHITECTURE.md), [`docs/2_WORKFLOW_AND_ROLES.md`](../2_WORKFLOW_AND_ROLES.md), [`docs/4_AGENT_DEV_GUIDELINES.md`](../4_AGENT_DEV_GUIDELINES.md), [`docs/adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md`](../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md), [`docs/features/QLICKHUB-PRODUCT-MCP/README.md`](../features/QLICKHUB-PRODUCT-MCP/README.md), [`docs/features/QLICKHUB-PRODUCT-MCP/contracts.md`](../features/QLICKHUB-PRODUCT-MCP/contracts.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah endpoint HTTP `GET /.well-known/oauth-protected-resource/mcp`, `GET /.well-known/oauth-protected-resource`, `ALL /mcp` (aktif hanya saat `MCP_OAUTH_ENABLED=true`) dan 4 tool MCP baca v1. Tidak mengubah schema database atau kontrak `/v1/*`.
- **Authorization impact:** Wajib token OAuth 2.1 `mcp` ber-audience `MCP_OAUTH_RESOURCE_URL`; seluruh otorisasi Workspace dan filter `tools/list` `K4` dievaluasi langsung dari membership PostgreSQL aktif per request.
- **Migration risk:** None (`0` migrasi DB baru; `npm run migrations:prod:check` mengonfirmasi Production tetap sinkron pada `20261215000108-create-mcp-oauth-store.cjs`).

## Changed files

- `apps/api/package.json` & `package-lock.json` — tambah `@modelcontextprotocol/server`, `@modelcontextprotocol/node`, dan devDependency `@modelcontextprotocol/client` (`0` audit hits).
- `apps/api/src/modules/mcp/mcpAuthServer.ts` — ekspor `McpResourceRuntime` (`resourceUrl`, `issuerUrl`, `verifier`) pada `app.locals.mcpResourceRuntime`.
- `apps/api/src/modules/mcp/mcpTokenVerifier.ts` — helper `principalOf` dan adaptor `toSdkTokenVerifier` ke `OAuthError`.
- `apps/api/src/modules/mcp/mcpServerFactory.ts` — factory server MCP stateless per request (`get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, dan `list_my_planner_workspaces` terfilter `K4`).
- `apps/api/src/modules/mcp/mcpRoutes.ts` — router Express `/mcp` & `/.well-known/oauth-protected-resource{/mcp}` dengan `mcpApiRateLimiter`, `verifyBearerToken`, dan passthrough `404` saat nonaktif.
- `apps/api/src/app.ts`, `apps/api/src/http/vercelHandler.ts`, `vercel.json` — mount `mcpRoutes` sebelum `enforceTrustedOrigin` dan rewrite Vercel untuk `/mcp` serta `/.well-known/oauth-protected-resource{/,:path*}`.
- `apps/api/src/modules/mcp/__tests__/mcpP1bUnit.test.ts` — unit test `404` flag-off, RFC 9728, RFC 6750 `401`/`403`, path kustom, Vercel `?path=`, `principalOf`, dan `429` rate limit.
- `apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts` — integration test PostgreSQL E2E OAuth PKCE `S256` + klien SDK (`2025` & `2026-07-28`), 2 Workspace, membership expired/archived, nonmember denial, downgrade role live, offboarding, revocation, dan `SP-4`.
- `apps/api/src/modules/mcp/__tests__/mcpOAuthPostgresIntegration.test.ts` — persempit `after()` cleanup `mcp_oauth_store` ke baris miliknya sendiri agar aman saat `node --test` paralel.
- `docs/features/QLICKHUB-PRODUCT-MCP/{contracts.md,README.md,breakdown.md,testing.md,phases/PHASE-01B.md}`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P1B.json`, dan laporan ini.

## Validation

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` Vite build `1877` modul; exit `0`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test`, `docs:completeness` `73` baseline / `0 baru`, `env:examples:test`, `env:examples:check`, `sdlc:test`, `migrations:prod:test`, `agent:policy:test`, `tier:test`, `theme:check`, `lint` `0` error & `15` warning web pra-ada, `typecheck`; exit `0`).
- `npm --prefix packages/contracts run test` — `111 passed, 0 failed, 0 skipped` (`28 suites`).
- `npm --prefix apps/web run test` — `178 passed (178)` file, `1031 passed (1031)` test (`vitest run`).
- `npm --prefix apps/api run test:integration` — `834 passed, 0 failed, 0 skipped` (`172 suites`, PostgreSQL disposable `qa_management_test`), termasuk `mcpP1bUnit` (`4/4`), `mcpP1bToolsPostgresIntegration` (`4/4`), `mcpOAuthUnit` (`10/10`), dan `mcpOAuthPostgresIntegration` (`6/6`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.

## Risks or follow-up

- Slice `P1b` tetap nonaktif (`MCP_OAUTH_ENABLED=false`) sampai `P2` (grooming tools), `P3` (publish & assignment conflict), dan UAT Preview/Production `P4/P5` disetujui Owner.
- `get_my_work_queue` mengikuti kontrak `workQueueService.getRoleAwareQueue` yang ada (`requireActiveMember`); penolakan eksplisit Workspace `archived` pada `get_my_work_queue` (dan tool detail Feature v2/v3) tercatat di `testing.md` sebagai agenda lanjutan.
- Worktree uji lama `.worktrees/wt-mcp-spike-harden` dan modifikasi `TODO.md` lokal di `codex/prd-mermaid-studio` tidak disentuh.

## Human decision summary

Implementasi `P1b` lulus seluruh uji E2/E3 lokal dengan `0` migrasi database baru dan aman digabung di balik `MCP_OAUTH_ENABLED=false`. PR **Tier 2** menunggu `CI/verify` hijau dan label `owner-approved` dari Owner (`AI-020`), lalu slice berikutnya adalah meminta Approval Window `P2` (tool baca/grooming Feature Spec Planner).

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (slice `P1a` merged PR #190 & Production migration applied; slice `P1b` built & tested pada `feat/mcp-p1b-read`, siap PR Tier 2; lanjut `P2`–`P6`).
