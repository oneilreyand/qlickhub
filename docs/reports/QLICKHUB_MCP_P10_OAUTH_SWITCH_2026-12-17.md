# QLICKHUB_MCP_P10_OAUTH_SWITCH — Laporan Slice P10 (`S1`: OAuth Multi-Akun & Manajemen Grant)

## Task

`QLICKHUB-PRODUCT-MCP-P10`: implementasi Wave 2 Slice `P10` (`S1` — aksi *"Masuk dengan akun lain"* pada alur interaksi OAuth `/oauth/interaction/:uid/switch` serta halaman manajemen & pencabutan grant OAuth milik akun terautentikasi di `GET /oauth/grants` dan `POST /oauth/grants/revoke`), tanpa migrasi database baru (`0` migrasi) dan tanpa perubahan React UI `apps/web` (`0` file).

## Outcome

User Qlick Hub yang memakai lebih dari satu akun/peran (mis. Owner, PO, Developer, QA) dari agent MCP di browser yang sama kini memiliki dua kendali eksplisit:

1. **Ganti akun saat otorisasi OAuth (`POST /oauth/interaction/:uid/switch`):** Baik dari tampilan *"Lanjutkan sebagai …"* (`continueAsPage`) maupun dari halaman *consent* saat sesi OIDC browser masih aktif (`consentPage`), user dapat menekan **"Masuk dengan akun lain"**. Jalur consent aktif menghapus hanya ephemeral OIDC `Session`/cookie (`clearInteractionSession`, `destroyInteraction`, signed cookie `qlickhub_mcp_switch`) lalu mengarahkan ulang (`303`) ke `/oauth/auth` tanpa inline `<script>` agar tetap kompatibel dengan CSP Helmet ketat.
2. **Isolasi grant & sesi web (`expiresWithSession: false`):** Konfigurasi `expiresWithSession: async () => false` memastikan token `AccessToken`/`RefreshToken` scope `mcp` milik akun pertama tetap aktif setelah sesi OIDC browser berdurasi 10 menit berakhir atau setelah user beralih ke akun kedua, tanpa menyentuh kuota `AuthSessionModel` web user.
3. **Kelola & cabut grant (`GET /oauth/grants`, `POST /oauth/grants/revoke`):** Halaman HTML berproteksi sesi web (`browserSessionUser`), CSP ketat, `Cache-Control: no-store`, `Referrer-Policy: same-origin`, HMAC CSRF, dan pemeriksaan `Origin` memungkinkan setiap akun meninjau grant aktifnya dari `public.mcp_oauth_store` (`McpOidcPostgresAdapter.listGrantsByAccount`) dan mencabut grant spesifik miliknya saja (`AccessToken`, `RefreshToken`, `AuthorizationCode`, `Grant.destroy()`), sekaligus menolak pencabutan lintas user.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P10` (`S1`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-10](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-10.md)); penutupan G5/G6 Feature induk tetap menunggu UAT client E4 nyata pada Production oleh Owner/QA.
- **Work Readiness Assessment:** `5/16`, `Ready` (Kejelasan `0`, Lapisan `1`, Data/Migrasi `0`, Authorization `2`, Shared contract `0`, Ketersinggungan `1`, Validasi `1`, Eksternal `0` untuk cakupan Build E2 + E3 `P10`).
- **User plan approval:** Disetujui Owner melalui `pilih b` (`2026-12-17`) untuk perluasan Wave 2 G0–G3 serta PR Tier 2 terpisah **`P10` (`S1`)** dan `P11` (`S2`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `apps/api/src/modules/mcp/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P10.json`, dan `TODO.md` (`0` migrasi DB, `0` UI React `apps/web`, `0` sentuhan pada `mcp_spike_oidc_store`, PR Tier 2 tanpa push langsung ke `main` atau label `owner-approved`).
- **Agent capability and access:** Dapat membaca SSoT & kode OIDC/MCP, memodifikasi router/views/adapter/auth server/tests/docs di worktree terpisah `.worktrees/wt-mcp-p10-oauth-switch`, dan memverifikasi suite unit, PostgreSQL integration, web, contracts, lint, typecheck, dan docs/SDLC gates secara lokal; UAT E4 di browser nyata terhadap `https://qlickhub.vercel.app/oauth` menunggu merge & deploy Production.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-10` multi-akun (`continueAsPage` & `consentPage`) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpOAuthUnit.test.ts` (markup, HTML escape, `/oauth/grants` 401/CSP) & PG `mcpOAuthPostgresIntegration.test.ts` (switch A→B preserving A tokens & web `AuthSessionModel`) | Accepted for E2+E3; E4 prod UAT pending |
| `REQ-10` manajemen & revokasi grant per akun | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpOAuthPostgresIntegration.test.ts` (`GET /oauth/grants` isolasi, penolakan CSRF/Origin, tolak revoke lintas akun, `401 invalid_token` pada token & refresh token pasca-revoke) | Accepted for E2+E3; E4 prod UAT pending |
| `setup.md` panduan multi-akun & grant | E1 + E2 / E1 + E2 | Pembaruan [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) & `docs:check` | Accepted for docs |

- **Evidence outcomes:** Verifikasi terarah unit & PostgreSQL (`mcpOAuthUnit.test.ts`, `mcpOAuthPostgresIntegration.test.ts`) serta rangkaian penuh CI lokal dijalankan ulang pasca-rebase ke `origin/main` dengan rincian pada bagian Validation di bawah.
- **Change Impact Map:** `Backend OAuth module + docs` — memperbarui [mcpInteractionViews.ts](../../apps/api/src/modules/mcp/mcpInteractionViews.ts), [mcpOidcPostgresAdapter.ts](../../apps/api/src/modules/mcp/mcpOidcPostgresAdapter.ts), [mcpAuthServer.ts](../../apps/api/src/modules/mcp/mcpAuthServer.ts), [mcpOAuthRoutes.ts](../../apps/api/src/modules/mcp/mcpOAuthRoutes.ts), menambah test E2/E3 di [mcpOAuthUnit.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpOAuthUnit.test.ts) & [mcpOAuthPostgresIntegration.test.ts](../../apps/api/src/modules/mcp/__tests__/mcpOAuthPostgresIntegration.test.ts), serta memperbarui dokumen Feature/Setup/TODO/manifest kualitas; `packages/contracts`, `apps/web`, skema DB, dan endpoint domain REST tidak berubah.
- **Decision Snapshot:** Memilih Opsi B (aksi *"Masuk dengan akun lain"* terpasang di server OAuth `/oauth` + `/oauth/grants` + `expiresWithSession: false`) daripada membuka endpoint/halaman React baru di `apps/web` atau menghapus `AuthSessionModel` web user. Rollback cukup revert PR Tier 2 (`0` migrasi DB).
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` & `e2e` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `browserSessionUser`, `interactionSecurityHeaders`, `limiters.endpoint`, `csrfTokenFor` / `signValue` / `verifySignedValue` HMAC, serta `McpOidcPostgresAdapter` tanpa tabel/model DB baru.
  - _Duplicate/overlap:_ Tidak menambah endpoint atau service baru di `apps/api/src/modules/auth` maupun menduplikasi halaman OAuth di `apps/web`.
  - _Obsolete/unused code & documentation:_ Memperbarui [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) agar pengguna multi-peran langsung mengetahui alur tombol switch & URL `/oauth/grants`.
  - _Boundary & best practice:_ Semua input HTML/URL di-escape (`escapeHtml`), semua mutasi `POST` memeriksa HMAC CSRF + `Origin` + `Referrer-Policy: same-origin` + `Cache-Control: no-store`, dan `revokeAccountGrant` memverifikasi kepemilikan `grant.accountId === user.id`.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi; indeks/kueri `listGrantsByAccount` memfilter `model = 'Grant'` & `payload->>'accountId'` dengan batas `limit = 100`).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan folder Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-051`, `ADR-052`, `DATA-007`, `AI-001`, `AI-013`, `AI-020`, `CONTRACT-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Kompatibel aditif — menambah form `POST /oauth/interaction/:uid/switch`, `GET /oauth/grants`, `POST /oauth/grants/revoke`, dan tombol *"Masuk dengan akun lain"* pada halaman interaksi OAuth.
- **Authorization impact:** Halaman & revokasi grant wajib sesi web terautentikasi `browserSessionUser`; kepemilikan grant diverifikasi server (`grant.accountId === user.id`), tanpa mengubah membership Workspace atau web `AuthSessionModel`.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `apps/api/src/modules/mcp/mcpInteractionViews.ts` — tombol *"Masuk dengan akun lain"* (`switch`), tautan ke `/oauth/grants`, `grantsLoginRequiredPage`, dan `grantsPage`.
- `apps/api/src/modules/mcp/mcpOidcPostgresAdapter.ts` — `listGrantsByAccount(accountId, limit)` untuk membaca grant aktif non-expired per akun dari `public.mcp_oauth_store`.
- `apps/api/src/modules/mcp/mcpAuthServer.ts` — `expiresWithSession: false`, `signValue`/`verifySignedValue`, `listAccountGrants`, `revokeAccountGrant`, `clearInteractionSession`, `destroyInteraction`.
- `apps/api/src/modules/mcp/mcpOAuthRoutes.ts` — handler `POST /oauth/interaction/:uid/switch`, `GET /oauth/grants`, `POST /oauth/grants/revoke`, dan kompatibilitas custom `issuerPath`.
- `apps/api/src/modules/mcp/__tests__/mcpOAuthUnit.test.ts` & `apps/api/src/modules/mcp/__tests__/mcpOAuthPostgresIntegration.test.ts` — cakupan uji E2 & E3 `P10`.
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-10.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P10.json`, `docs/reports/QLICKHUB_MCP_P10_OAUTH_SWITCH_2026-12-17.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan pembaruan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p10-oauth-switch` (`feat/mcp-p10-oauth-switch`, baseline `origin/main` @ `5a4efe34`, `0` migrasi baru; `0` file kode/test berubah pasca laporan ini):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web`).
- `npm --prefix packages/contracts run test` — **`128 passed, 0 failed, 0 skipped`** (`32 suites`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 186 passed (186)`**, **`Tests 1098 passed (1098)`**.
- Suite penuh `apps/api` (`db:migrate --env test` & `node --test --test-concurrency=1` pada PostgreSQL lokal disposable bersih `qa_management_test_p10_13497`) — **`889 passed, 0 failed, 0 skipped`** (`190 suites`, termasuk `mcpOAuthUnit.test.ts` `12/12`, `mcpOAuthPostgresIntegration.test.ts` `7/7`, dan `dataApiLockdownMigration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_17317.`**
- `npm run validate` — lulus:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68` gap (`DS-R01=59`, `DS-R03=9`); `68 sudah di baseline, 0 baru, 2 sudah beres`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0` errors, `15` warning pra-eksisting di `apps/web`), & `typecheck` — lulus.
- `npm run validate`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, & `node scripts/checkTier.mjs --base origin/main` — diverifikasi ulang pasca pembaruan laporan pada commit final sebelum push (`Tier 2`, cakupan `15` berkas).

## Risks or follow-up

- Verifikasi manual browser Production di `https://qlickhub.vercel.app/oauth` & `/oauth/grants` pasca merge PR Tier 2 `P10` menjadi tindak lanjut ringan pada ceklis UAT E4 bersama Owner.

## Human decision summary

Slice `P10` (`S1`) menyelesaikan alur multi-akun OAuth (*"Masuk dengan akun lain"*) dan manajemen/revokasi grant per pengguna dengan `0` migrasi database dan `0` perubahan `apps/web`. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`P10` `S1` lulus uji E2/E3 di `feat/mcp-p10-oauth-switch`, menunggu merge PR Tier 2 & kelanjutan slice Wave 2 berikutnya).
