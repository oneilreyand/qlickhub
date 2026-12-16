# Qlick Hub Product MCP — Build P1a (OAuth 2.1, Store PostgreSQL, Rate Limiter)

## Task

`QLICKHUB-PRODUCT-MCP` (`P1a`, lanjutan G3) — implementasi pondasi resmi OAuth 2.1 Authorization
Server (`/oauth`), migrasi skema PostgreSQL non-spike (`mcp_oauth_store` ber-RLS sesuai `DATA-007`),
rate limiter PostgreSQL terdistribusi untuk `/oauth` & `/mcp`, serta integrasi Vercel rewrite tanpa
memecah stabilitas Production sebelum `db:migrate:prod` (`ADR-039`) dan aktivasi env var.

## Outcome

1. **Skema OAuth resmi & aman (`20261215000108-create-mcp-oauth-store.cjs`):**
   - Membuat tabel additive `public.mcp_oauth_store` (`ENABLE ROW LEVEL SECURITY`, zero permissive
     policy, `REVOKE ALL` dari `PUBLIC`/`anon`/`authenticated` sesuai `DATA-007` / `ADR-050`).
   - Sesuai pilihan eksplisit Owner (**Opsi 1**), migrasi tidak menjalankan `DROP TABLE` terhadap
     tabel kosong `mcp_spike_oidc_store`.
2. **Adapter OIDC & Cleanup `expires_at` (`mcpOidcPostgresAdapter.ts`):**
   - `AccessToken`, `RefreshToken`, dan `AuthorizationCode` disimpan dengan key SHA-256 (`sha256:...`),
     `jti` mentah dihapus dari JSONB `payload` (hanya dipulihkan di memori saat `find`), seluruh
     query memakai `logging: false`.
   - Pembersihan baris kedaluwarsa berjalan oportunistik pada setiap `upsert()` (`LIMIT 50 FOR UPDATE
SKIP LOCKED`) serta tersedia melalui `McpOidcPostgresAdapter.purgeExpired()`.
3. **Rate Limiter PostgreSQL Terdistribusi (`rateLimit.ts`):**
   - `createMcpRateLimiter` mereuse `PostgresRateLimiter` + `DistributedRateLimitStore`
     (`public.consume_link_preview_rate_limit`) dengan prefix identifier HMAC SHA-256 terpisah
     (`mcp-oauth-login`, `mcp-oauth-register`, `mcp-oauth-endpoint`, `mcp-api`).
   - Aktif di Vercel **Preview** dan **Production** (meskipun `NODE_ENV !== 'production'`), dan
     _fail-closed_ bila `RATE_LIMIT_KEY_SECRET` tidak tersedia pada store `postgres`.
4. **Server OAuth 2.1 (`/oauth`) & Safe Rollout (`MCP_OAUTH_ENABLED`):**
   - `oidc-provider@9.16.1` dengan PKCE `S256`-only, CIMD `draft-03`, DCR, RFC 9207 `iss`, RFC
     8252 loopback dynamic port, strict `resourceIndicators` (`mcp`), `cookieSecret` & EC P-256
     `signingJwk` _fail-closed_ untuk store `postgres`, proteksi anti-CSRF HMAC + `Origin` +
     `Referrer-Policy: same-origin`, dan consent anti-spoofing (`client_id`, sumber DCR/CIMD,
     `redirect_uri`, `scope`).
   - `MCP_OAUTH_ENABLED` default `false` sehingga merge ke `main` tetap aman sampai Owner menjalankan
     migrasi Production (`ADR-039`) dan mengatur variabel `MCP_OAUTH_*` di Vercel.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** `QLICKHUB-PRODUCT-MCP`, jalur **Penuh**. Tahap 0–3 (`G0`–`G3`)
  berstatus `Disetujui` di [README fitur](../features/QLICKHUB-PRODUCT-MCP/README.md); Tahap 4 Build
  slice `P1a` berstatus `Kandidat teruji` di
  [PHASE-01.md](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-01.md).
- **Work Readiness Assessment:** WRA slice `P1a` = **7/16, `Ready`** (`req 0, lap 1, data 1, auth 2,
contract 0, ketersinggungan 1, val 1, ext 1`), sesuai Breakdown G3 (`WRA <= 8/16`).
- **User plan approval:** Owner menyetujui `setuju G3 P1a` + memilih **Opsi 1** (buat `mcp_oauth_store`
  additive tanpa `DROP TABLE mcp_spike_oidc_store`) pada 2026-12-15.
- **Approval Window / high-risk decisions:** Task `QLICKHUB-PRODUCT-MCP-P1A`, baseline `f067251d`
  (`origin/main`), penambahan dependensi `oidc-provider@^9.15.0` (terpasang `9.16.1`, `0` kerentanan
  baru di `oidc-provider`/`jose`), migrasi additive ber-RLS, tanpa mutasi/deploy langsung ke
  Production, PR melalui jalur **Tier 2** menunggu label `owner-approved` dan `migrations:prod:check`.
- **Agent capability and access:** Executor dapat membaca seluruh SSoT/kode, menulis kode &
  migrasi, menguji PostgreSQL lokal disposable (`qa_management_test` dan `qa_management_phase0_verify_69820`),
  serta menjalankan build/test penuh. Executor tidak mengakses DB Production atau Vercel env Production.
- **AC-to-evidence matrix:**

| Lingkup P1a                                                                                                             | Level bukti | Bukti primer & lingkungan                                                                                                                                      | Status                                                   |
| ----------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Clean migration + `DATA-007` RLS + rollback `undo -> migrate`                                                           | E3 / E3     | `db:verify:clean-migrations` (`qa_management_phase0_verify_69820`), `sequelize-cli undo -> migrate`, `dataApiLockdownMigration.test.js` (`qa_management_test`) | Terpenuhi                                                |
| OAuth PKCE `S256`, CSRF, `Origin`, `iss`, hashed PG store, cleanup `expires_at`, cross-instance verify/refresh/revokasi | E3 / E3     | `mcpOAuthPostgresIntegration.test.js` & `mcpOAuthUnit.test.ts` (`10/10` unit, `6/6` PG integration)                                                            | Terpenuhi                                                |
| Rate limiter PG terdistribusi lintas instance                                                                           | E3 / E3     | Uji dua pool `Sequelize` independen (`429 RATE_LIMITED`) di `mcpOAuthPostgresIntegration.test.js` + `postgresRateLimitIntegration.test.js`                     | Terpenuhi                                                |
| Regresi monorepo penuh + governance (`docs:check`, `docsys`, `sdlc`, `quality`)                                         | E2 / E3     | `apps/api` `826/826` (`170` suite), `packages/contracts` `111/111`, `apps/web` `1033/1033` (`179` file), `npm run build`, `npm run validate`                   | Terpenuhi (verifikasi CI & `owner-approved` menunggu PR) |

- **Evidence outcomes:** seluruh suite `contracts` (`111/111`), `apps/api` (`826/826`), `apps/web`
  (`1033/1033`), migrasi bersih + rollback, `build`, `typecheck`, `lint`, `docs:check`, `docsys`,
  dan `sdlc:check` lulus dengan `0` kegagalan pada run terakhir; `migrations:prod:check` diharapkan
  berstatus `pending` di PR sampai Owner menerapkan migrasi `20261215000108` di Production (`ADR-039`).
- **Change Impact Map:** Cross-boundary change (`apps/api/src/db/migrations`, `config/env.ts`,
  `http/middleware/rateLimit.ts`, `http/vercelHandler.ts`, `modules/mcp/*`, `app.ts`, `vercel.json`,
  `.env*.example`, `docs/*`, `quality/manifests/*`). Tidak mengubah tabel domain Task/Workspace atau UI
  React produk.
- **Decision Snapshot:** Memilih reuse `PostgresRateLimiter` + `DistributedRateLimitStore` dengan prefix
  HMAC terpisah (`mcp-oauth-*`) agar tidak menggandakan tabel/fungsi SQL bucket rate limit; memilih
  batas login `10` percobaan / `5` menit (`skipSuccessfulRequests: false`) karena `decrement()` pada
  `DistributedRateLimitStore` tidak menghapus marker PostgreSQL; mempertahankan `MCP_OAUTH_ENABLED`
  default `false` untuk rilis bertahap aman.
- **Agent handoff and independent verification:** Baseline `f067251d` (`origin/main`), disiapkan untuk
  verifikasi GitHub CI + review Owner (`owner-approved` Tier 2).
- **Quality review:**
  - _Reuse / DRY:_ `createMcpRateLimiter` mereuse `PostgresRateLimiter`, `DistributedRateLimitStore`,
    dan `opaqueRateLimitKey`; interaksi login browser mereuse `accessTokenFromRequest`, `verifyToken`,
    dan `sessionManager.isSessionActive`. _Resolved._
  - _Duplicate / overlap:_ Route OAuth disatukan di `mcpOAuthRoutes.ts` agar sesuai extractor `docsys`
    tanpa duplikasi router. _Resolved._
  - _Obsolete / unused code:_ Tidak ada dead code di modul baru (`noUnusedLocals` / `noUnusedParameters`
    lulus); tabel kosong `mcp_spike_oidc_store` sengaja dibiarkan di Production sesuai Opsi 1 Owner.
    _Documented._
  - _Tests & documentation:_ Unit (`10/10`) dan PostgreSQL integration (`6/6`) baru lulus serta seluruh
    regresi monorepo hijau; `contracts.md`, `PHASE-01.md`, `testing.md`, `DEPLOYMENT_AND_ENVIRONMENTS.md`,
    `TODO.md`, dan `.env*.example` diperbarui dalam PR yang sama. _Resolved._
- **Cross-layer quality gates:** Data access & migrations mematuhi `DATA-007` RLS + indeks `grant_id`,
  `uid`, `user_code`, `expires_at` + bounded batch cleanup `LIMIT 50 FOR UPDATE SKIP LOCKED` dan query
  `logging: false`; tampilan HTML standalone interaksi OAuth memakai kontras Stitch (`#B1E743`/`#141413`)
  dan kontrol `>= 44px` (`apps/web` tidak berubah).

## Source of truth and impact

- **Applicable SSoT:** [`docs/1_ARCHITECTURE.md`](../1_ARCHITECTURE.md),
  [`docs/adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md`](../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md),
  [`docs/DEPLOYMENT_AND_ENVIRONMENTS.md`](../DEPLOYMENT_AND_ENVIRONMENTS.md),
  [`docs/4_AGENT_DEV_GUIDELINES.md`](../4_AGENT_DEV_GUIDELINES.md).
- **Policy IDs:** `AUTH-001`, `AUTH-002`, `DATA-001`, `DATA-007`, `AI-006`, `AI-013`, `AI-020`,
  `SDLC-001`, `SDLC-002`, `TEST-001`, `DOC-004`, `DOC-005`, `DOC-006`.
- **Data/interface impact:** Tabel additive baru `public.mcp_oauth_store` (RLS aktif); endpoint OAuth
  `/oauth/*` dan `/.well-known/oauth-authorization-server/oauth` aktif hanya ketika `MCP_OAUTH_ENABLED=true`.
- **Authorization impact:** OAuth autentikasi user Qlick Hub tanpa menambah kuota sesi web; tidak ada
  perubahan role Workspace ataupun bypass policy endpoint bisnis (tool `/mcp` baru masuk `P1b`).
- **Migration risk:** Rendah / additive only (`CREATE TABLE IF NOT EXISTS` + RLS); `down()` hanya
  menghapus `public.mcp_oauth_store`. Wajib diterapkan Owner di Production (`db:migrate:prod`) sebelum
  merge (`ADR-039`).

## Changed files

- `apps/api/package.json`, `package-lock.json` — tambah `oidc-provider@^9.15.0` (`9.16.1`).
- `apps/api/src/db/migrations/20261215000108-create-mcp-oauth-store.cjs` — migrasi tabel OAuth resmi ber-RLS.
- `apps/api/src/modules/mcp/{mcpOAuthConfig.ts,mcpOidcPostgresAdapter.ts,mcpInteractionViews.ts,mcpAuthServer.ts,mcpOAuthRoutes.ts,oidc-provider.d.ts}` — modul OAuth 2.1, adapter PG + cleanup, consent anti-spoofing, router.
- `apps/api/src/modules/mcp/__tests__/{mcpOAuthUnit.test.ts,mcpOAuthPostgresIntegration.test.ts}` — suite unit dan integrasi PostgreSQL.
- `apps/api/src/http/middleware/rateLimit.ts`, `apps/api/src/http/vercelHandler.ts`, `apps/api/src/config/env.ts`, `apps/api/src/app.ts`, `vercel.json` — wiring distributed PG limiter, rewrite Vercel, env validation.
- `.env.example`, `.env.production.example`, `docs/DEPLOYMENT_AND_ENVIRONMENTS.md`, `docs/features/QLICKHUB-PRODUCT-MCP/{README,breakdown,contracts,phases/PHASE-01,testing}.md`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P1A.json`, `docs/reports/QLICKHUB_MCP_P1A_OAUTH_2026-12-15.md` — dokumentasi & quality manifest.

## Validation

Verifikasi akhir dijalankan di worktree `feat/mcp-p1a-oauth` (`Node v24.15.0`):

- `npm --prefix apps/api run db:verify:clean-migrations`: pass (`qa_management_phase0_verify_69820`)
- `sequelize-cli db:migrate:undo --name 20261215000108-create-mcp-oauth-store.cjs && db:migrate`: pass (`0.011s` revert, `0.028s` migrate)
- `npm --prefix apps/api run test:integration`: **826/826** pass across 170 suites (`0` fail, `0` skipped), termasuk `mcpOAuthUnit.test` (`10/10`), `mcpOAuthPostgresIntegration.test` (`6/6`), `dataApiLockdownMigration.test`, `postgresRateLimitIntegration.test`
- `npm --prefix packages/contracts run test`: **111/111** pass across 28 suites (`0` fail, `0` skipped)
- `npm --prefix apps/web run test`: **179 test files / 1033 tests** pass (`0` fail, `0` skipped)
- `npm run build`, `npm run lint` (`0` errors, `15` pre-existing web warnings), dan `npm run validate` dicatat pada Evidence PR.

## Risks or follow-up

- `ADR-039`: `migrations:prod:check` pada PR akan gagal sampai Owner menerapkan migrasi additive
  `20261215000108-create-mcp-oauth-store.cjs` ke database Production sebelum merge.
- Setelah merge, OAuth Production tetap nonaktif (`MCP_OAUTH_ENABLED=false`) sampai slice `P1b` (`/mcp`
  resource server) dan konfigurasi secret `MCP_OAUTH_COOKIE_SECRET` / `MCP_OAUTH_SIGNING_JWK`
  ditetapkan.
- Slice berikutnya: `P1b` (memerlukan Approval Window terpisah setelah PR `P1a` merge).

## Human decision summary

PR ini siap direview Owner untuk: (1) persetujuan Tier 2 (`owner-approved`), dan (2) penerapan migrasi
additive `20261215000108-create-mcp-oauth-store.cjs` ke Production sebelum merge (`ADR-039`).

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`Layer: PRD=Done, BE=In progress, FE=Todo`).
