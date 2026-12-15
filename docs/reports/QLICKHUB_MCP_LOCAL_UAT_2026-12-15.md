# Qlick Hub Product MCP — Hardening P0 & UAT Lokal (`spike/mcp-oauth-harden-p0`, 2026-12-15)

## Task

`QLICKHUB-PRODUCT-MCP` — mencatat hasil implementasi hardening keamanan P0/P1 dan UAT lokal
terhadap branch eksperimental `spike/mcp-oauth-harden-p0` (lanjutan dari
[audit keamanan 2026-12-14](QLICKHUB_MCP_AUDIT_2026-12-14.md)), serta menyusun dua ADR usulan
berstatus `Proposed` ([ADR-051](../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md) dan
[ADR-052](../adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md)).

> [!NOTE]
> `origin/main` belum memuat runtime MCP (`apps/api/src/modules/mcp/**` masih berada di branch
> eksperimental `spike/mcp-oauth-harden-p0`). Dokumen ini hanya mencatat bukti verifikasi pada
> branch spike dan hasil UAT lokal sebelum pembersihan lingkungan uji sementara.

## Outcome

1. **Perbaikan keamanan P0/P1 pada `spike/mcp-oauth-harden-p0` (`66c6324`, `0344a52`, `5b6456fb`):**
   - `signingJwk` ES256 dipakai eksplisit dan konfigurasi `signingJwk` / `cookieSecret` bersifat
     _fail-closed_ saat store PostgreSQL aktif.
   - Rate limiter khusus OAuth & `/mcp` (`createMcpRateLimiter`) dibuat terpisah agar tetap aktif
     di Preview dan Production (tidak ikut skip non-production pada `loginRateLimiter`).
   - Form interaksi OAuth (`/oauth/interaction/:uid/{login,continue,confirm,abort}`) dilindungi
     token anti-CSRF HMAC, validasi `Origin`, dan header `Referrer-Policy: same-origin`.
   - Halaman consent menampilkan `client_id` / domain asal, status label unverified DCR vs CIMD,
     `redirect_uri`, dan scope yang diminta; RFC 9728 mengiklankan `scopes_supported: ['mcp']`.
   - Migrasi `20261119190000-spike-mcp-oidc-store.cjs` mengaktifkan `ENABLE ROW LEVEL SECURITY`
     sesuai `ADR-050` / `DATA-007`.
   - Adapter `McpOidcPostgresAdapter` menghapus `jti` mentah dari kolom JSONB `payload` saat
     menyimpan `AccessToken`, `RefreshToken`, dan `AuthorizationCode` (mengembalikan `jti` di memori
     saat `find`), serta menonaktifkan SQL logging pada query store token (`logging: false`).
   - Konfigurasi `vercel.json` di branch spike menyertakan rewrite root `.well-known`.
2. **Verifikasi dependensi & internal `oidc-provider@9.15.0`:**
   - Versi paket terpasang di spike: `@modelcontextprotocol/server 2.4.0`,
     `@modelcontextprotocol/node 2.1.2`, `@modelcontextprotocol/client 2.4.0`, `oidc-provider 9.15.0`.
   - `npm audit --json` menemukan **0** kerentanan pada dependensi MCP/OIDC (`44` kerentanan
     pra-eksisting lain di repo: 5 critical, 13 high, 26 moderate).
   - Pemeriksaan sumber `oidc-provider@9.15.0`: cookie default `httpOnly: true, sameSite: 'lax'`,
     `pkce.js` menegakkan `S256`-only, dan `fetch_request.js` untuk CIMD menegakkan
     `AbortSignal.timeout(2500)`, batas payload `5 * 1024` byte, `redirect: 'manual'`, serta
     pemblokiran special-use IP (`destroySpecialUseSocket`) melalui `undici` dispatcher Node 24.
3. **UAT Lokal & Pembersihan:**
   - **Codex CLI (`codex exec`, v0.156.1)** lulus alur penuh CIMD (`https://chatgpt.com/oauth/codex/client.json`),
     PKCE `S256`, `Grant`, `AccessToken`, `RefreshToken`, dan pemanggilan live tool `get_my_profile`
     (`owner@assist.id` / `Reyand`) serta `list_my_workspaces` (`Fintech Ecosystem & Core Banking Platform`,
     role `owner`).
   - **Browser Chrome nyata (Playwright, pasca-commit `0344a520`)** lulus alur login, consent,
     callback, dan `tools/list` (`owner@assist.id` → 4 tool termasuk `list_my_planner_workspaces`;
     `dev.be@assist.id` → 3 tool).
   - **Probe awal CIMD Antigravity (`curl`)** pada `GET /oauth/auth` dengan
     `client_id=https://antigravity.google/oauth/client-metadata.json` dan
     `redirect_uri=https://antigravity.google/oauth-callback` mengembalikan `HTTP/1.1 303 See Other`
     menuju `/oauth/interaction/...`.
   - Server lokal sementara (port `4000`), DB sementara `qlickhub_mcp_local_uat`, dan entri config
     `qlickhub-local` pada Codex, Claude Code, dan Antigravity telah dihentikan/dihapus setelah UAT.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Feature Penuh `QLICKHUB-PRODUCT-MCP`, tahap 0–3 tetap
  **Draft** (`origin/main` belum berisi runtime MCP).
- **Work Readiness Assessment:** WRA implementasi Feature MCP tetap **13/16, `Blocked`** sampai
  keputusan G1/G2 (`ADR-051`, `ADR-052`), evaluasi `quality/tier2-paths.txt`, serta deployment & UAT
  **Vercel Preview** HTTPS diselesaikan. Dokumentasi Batch 3 ini hanya menambahkan ADR berstatus
  `Proposed`, laporan UAT ini, dan tautan status.
- **User plan approval:** Owner menyetujui `ok jalankan` pada chat 2026-12-15 untuk menyelesaikan
  hardening `McpOidcPostgresAdapter`, cleanup UAT lokal, dan pembukaan PR Tier 2 Batch 3.
- **AC-to-evidence matrix (verifikasi kode spike `5b6456fb` + docs Batch 3):**

| Lingkup                                              | Level bukti     | Bukti primer & lingkungan                                                                                                                                                                                                              | Status                                  |
| ---------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Build & unit test auth/rewrite (`5b6456fb`)          | E2              | `npm --prefix apps/api run build` (exit 0); `mcpSpikeAuth.test.js` + `mcpSpikeVercelRewrite.test.js` (`14/14 pass, 0 fail, 0 skipped`)                                                                                                 | Pass                                    |
| Integrasi PostgreSQL bersih (`5b6456fb`)             | E3              | DB disposable `qlickhub_mcp_final_e3_tmp` migrasi bersih; `mcpSpikeTools` (`7/7 pass`), `mcpSpikeOAuth (memory)` (`6/6 pass, 2 skipped`), `mcpSpikeOAuth (postgres)` (`8/8 pass, 0 fail, 0 skipped`) termasuk asersi `payload->>'jti'` | Pass                                    |
| UAT klien lokal (`http://localhost:4000/mcp`)        | E3 / E4 parsial | Codex CLI `codex exec` v0.156.1 (CIMD + tool call live), Chrome Playwright (`owner` 4 tool, `dev.be` 3 tool), probe `curl` CIMD Antigravity (`303`)                                                                                    | Parsial (Antigravity UI & Claude belum) |
| Validasi dokumentasi Batch 3 (`docs/mcp-adr-drafts`) | E2              | `docs:check`, `docs:completeness`, `prettier --check` pada worktree `docs/mcp-adr-drafts`                                                                                                                                              | Pass                                    |

## Cakupan yang Belum Diverifikasi (Open Gaps)

- **Vercel Preview HTTPS:** Belum dilakukan deploy Preview maupun UAT lintas client terhadap
  endpoint HTTPS publik yang menjadi target sebenarnya (seluruh uji UAT di atas memakai
  `http://localhost:4000/mcp`).
- **Klien yang belum UAT end-to-end:** Aplikasi desktop **Antigravity IDE** (tombol Authenticate di
  pengaturan MCP client) serta **Claude Code / Claude Web** belum diverifikasi login end-to-end.
- **Catatan lingkungan uji sementara (non-kode):** Selama penyiapan UAT sebelumnya, database
  `qlickhub-preview` menyimpan dump skema parsial (44 tabel kosong, 42 belum ber-RLS), sedangkan
  database `qlickhub` Production memiliki tabel kosong ber-RLS `mcp_spike_oidc_store` yang belum
  dipakai oleh kode `main`.
- **Tindak lanjut pra-Build:** Evaluasi penambahan `apps/api/src/modules/mcp/**` ke
  `quality/tier2-paths.txt` (`ADR-028`), status `Proposed` → `Accepted` untuk `ADR-051` & `ADR-052`
  disertai pembaruan SSoT `docs/1_ARCHITECTURE.md` / `docs/POLICY_REGISTRY.md`, serta pemecahan WRA
  per phase di `breakdown.md`.

## Validation

Verifikasi branch spike `spike/mcp-oauth-harden-p0` (`5b6456fb`, Node `24.15.0`):

- `npm --prefix apps/api run build` → exit `0`
- Unit test `mcpSpikeAuth.test.js` + `mcpSpikeVercelRewrite.test.js` → `14/14 pass, 0 fail, 0 skipped`
- Migrasi PostgreSQL disposable `qlickhub_mcp_final_e3_tmp` (`TEST_DATABASE_URL=...`) → exit `0`
- `mcpSpikeTools.integration.test.js` → `7/7 pass, 0 fail, 0 skipped`
- `mcpSpikeOAuth.integration.test.js` (`memory`) → `6/6 pass, 0 fail, 2 skipped` (khusus Postgres)
- `mcpSpikeOAuth.integration.test.js` (`postgres`) → `8/8 pass, 0 fail, 0 skipped`
- `prettier --check` & `eslint` pada berkas adapter/test yang diubah (`5b6456fb`) → exit `0`
- Validasi docs Batch 3 di branch `docs/mcp-adr-drafts` dijalankan lewat `node scripts/checkDocs.mjs`,
  `node tools/docsys/cli.mjs completeness`, dan `prettier --check`.
