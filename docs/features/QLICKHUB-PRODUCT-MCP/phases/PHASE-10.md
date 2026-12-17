# QLICKHUB-PRODUCT-MCP — Build Phase P10 (`S1`: OAuth Multi-Akun & Manajemen Grant)

**Status:** Disetujui
**Baseline:** `origin/main` @ `5a4efe34` (pasca Wave 2 G0–G3 Docs PR `#228`, `#229`, `#230`)
**Worktree & Branch:** `.worktrees/wt-mcp-p10-oauth-switch` · `feat/mcp-p10-oauth-switch`
**WRA:** 5/16 (`Ready` untuk E2 + E3 — `0` migrasi DB, `0` perubahan UI React `apps/web`, E4 client browser OAuth nyata di Production tetap di fase G5/G6 bersama Owner)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-051`, `ADR-052`, `DATA-007`, `AI-001`, `AI-013`, `AI-020`, `CONTRACT-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P10

- **Persetujuan Owner:** `pilih b` (`2026-12-17`) terhadap rencana Wave 2 (`REQ-10`, WRA `5/16`, `Ready`), Decision Snapshot Opsi B (**tombol *"Masuk dengan akun lain"* + pengelolaan/revokasi grant OAuth per user di server OAuth tanpa menyentuh sesi web `AuthSessionModel` maupun memutus token akun sebelumnya**), dan Approval Window slice **`P10`** (`QLICKHUB-PRODUCT-MCP-P10`) sebagai PR Tier 2 terpisah dengan `0` migrasi database.
- **Ruang lingkup:**
  1. Tampilan HTML interaksi OAuth & manajemen grant di [mcpInteractionViews.ts](../../../../apps/api/src/modules/mcp/mcpInteractionViews.ts): tombol `Masuk dengan akun lain` (`POST /oauth/interaction/:uid/switch`) pada `continueAsPage` & `consentPage` + tautan ke halaman grant, serta halaman `grantsLoginRequiredPage` & `grantsPage` dengan escape HTML ketat dan tombol revokasi bertarget sentuh minimum.
  2. Adapter PostgreSQL [mcpOidcPostgresAdapter.ts](../../../../apps/api/src/modules/mcp/mcpOidcPostgresAdapter.ts): metode `McpOidcPostgresAdapter.listGrantsByAccount(accountId, limit)` untuk membaca grant aktif non-expired milik user langsung dari `public.mcp_oauth_store`.
  3. Server OAuth [mcpAuthServer.ts](../../../../apps/api/src/modules/mcp/mcpAuthServer.ts): `expiresWithSession: async () => false` (agar penghapusan/ekspirasi OIDC browser `Session` berdurasi 10 menit atau aksi ganti akun tidak merusak `AccessToken` / `RefreshToken` milik akun A yang hanya meminta scope `mcp`), helper HMAC terpadu `signValue`/`verifySignedValue`, `recordAccountGrant`, `listAccountGrants`, `revokeAccountGrant` (`AccessToken.revokeByGrantId` + `RefreshToken.revokeByGrantId` + `AuthorizationCode.revokeByGrantId` + `grant.destroy()`), `clearInteractionSession`, `destroyInteraction`, dan `appLoginUrl`.
  4. Rute OAuth [mcpOAuthRoutes.ts](../../../../apps/api/src/modules/mcp/mcpOAuthRoutes.ts): `POST /oauth/interaction/:uid/switch` (jalur `continueAsPage` memakai cookie signed `qlickhub_mcp_switch`, serta jalur active `_session` `consentPage` yang hanya menghapus OIDC browser session lalu me-redirect 303 ke `/oauth/auth` untuk re-login tanpa inline `<script>` agar patuh CSP Helmet), `GET /oauth/grants`, dan `POST /oauth/grants/revoke` dengan CSP ketat, `Referrer-Policy: same-origin`, `Cache-Control: no-store`, CSRF HMAC + `Origin`, rate limiter terdistribusi, serta dukungan `issuerPath` kustom.
  5. Unit test & integration test PostgreSQL: penambahan kasus `P10` di [mcpOAuthUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpOAuthUnit.test.ts) dan [mcpOAuthPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpOAuthPostgresIntegration.test.ts).
  6. Dokumentasi operasional & SDLC: [setup.md](../setup.md), [contracts.md](../contracts.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [README.md](../README.md), [TODO.md](../../../../TODO.md), laporan verifikasi, dan manifest kualitas `P10`.
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), perubahan React SPA `apps/web` (`0` file), sentuhan pada `mcp_spike_oidc_store`, tool MCP baru (`P11`–`P16`), penghapusan `AuthSessionModel` web user, atau penambahan label `owner-approved`.

## Keputusan Teknis P10

- **Isolasi Sesi OIDC (`expiresWithSession: false`) vs Re-login Bersih:** Pada `oidc-provider`, default `expiresWithSession` bernilai `!hasOfflineAccess` sehingga grant tanpa `offline_access` (`scope: 'mcp'`) ikut mati saat OIDC browser `Session` berdurasi 600 detik habis atau dibersihkan ketika user lain login di browser yang sama. Dengan `expiresWithSession: async () => false` serta clearing hanya OIDC `Session`/cookie (`clearInteractionSession` + `destroyInteraction` + redirect 303 ke `/oauth/auth`) pada saat user menekan *"Masuk dengan akun lain"*, Agent 1 (Akun A: mis. PO) tetap aktif sementara Agent 2 / tab lain login ulang sebagai Akun B (mis. QA/Dev), dan web `AuthSessionModel` browser tetap utuh.
- **Revokasi Terbatas Pemilik Akun (`GET /oauth/grants`, `POST /oauth/grants/revoke`):** Daftar grant hanya dibaca untuk user terautentikasi sesi web `browserSessionUser`, tiap form cabut dilindungi token CSRF HMAC + `Origin` check, dan `revokeAccountGrant` menolak/mengabaikan `grantId` milik user lain (`grant.accountId !== accountId`).

## Verifikasi Slice P10

Bukti verifikasi penuh tercatat pada [laporan P10](../../../reports/QLICKHUB_MCP_P10_OAUTH_SWITCH_2026-12-17.md).

- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `quality/**`).
