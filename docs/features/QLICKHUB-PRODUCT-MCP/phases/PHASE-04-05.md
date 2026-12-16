# QLICKHUB-PRODUCT-MCP — Build/Enablement Phase P4/P5 (Opsi A: Production MCP OAuth Enablement & Setup Guide)

**Status:** Aktif di Production untuk UAT E4 Tier A
**Baseline:** `origin/main` @ `14d90b20` (pasca `PR #197` / `P6`)
**Worktree & Branch:** `.worktrees/wt-mcp-p4-p5` · `feat/mcp-p4-p5`
**WRA:** 6/16 (`Ready` — dalam batas `<= 8/16` G3 Breakdown, `0` migrasi & `0` perubahan kode API)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AI-003`, `AI-009`, `AI-013`, `AI-020`, `DOC-003`, `DOC-004`, `DOC-005`, `DOC-006`, `RELEASE-001`, `RELEASE-002`, `TEST-001`

## Approval Window P4/P5

- **Persetujuan Owner:** `ok jalankan opsi a` (2026-12-16) pasca merge PR `#197` (`P6`) ke `main`.
- **Ruang lingkup:**
  1. Pembersihan worktree merged `.worktrees/wt-mcp-p6-assign` / branch `feat/mcp-p6-assign`.
  2. Konfigurasi 6 variabel environment backend-only `MCP_OAUTH_*` di Vercel Production (nilai secret di-generate lokal & disimpan terenkripsi langsung via Vercel CLI tanpa dicetak/disimpan di repo) + redeploy commit `main` (`14d90b20`) ke alias `https://qlickhub.vercel.app`.
  3. Smoke verification publik HTTPS Production atas health DB, metadata RFC 9728 & RFC 8414, JWKS P-256 publik, challenge `401 Bearer` + rate limit PostgreSQL, serta CIMD login page & cookie keamanan untuk **Antigravity**, **Claude Code**, dan **Codex**.
  4. Pembaruan [setup.md](../setup.md), [README.md](../README.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [release.md](../release.md), `TODO.md`, dan [laporan P4/P5](../../../reports/QLICKHUB_MCP_P4_P5_ENABLEMENT_2026-12-16.md).
- **Di luar ruang lingkup:** Penambahan/penghapusan `owner-approved`, migrasi database baru (`mcp_oauth_store` sudah applied `92`), perubahan kode runtime `apps/`/`packages/`, penutupan `G5`/`G6` sebelum E4 UAT client, dan pembersihan `.worktrees/wt-mcp-spike-harden` / `codex/prd-mermaid-studio`.

## Verifikasi Live Production (`https://qlickhub.vercel.app`)

Redeploy commit `main` (`14d90b20`) pada Production: `https://qlickhub-fg0lv9v4c-oneilreyands-projects.vercel.app` → alias `https://qlickhub.vercel.app`:

- `GET /v1/health` → `200`, `database.status: "connected"`, `migrations.latest: "20261215000108-create-mcp-oauth-store.cjs"`, `applied: 92`.
- `GET /.well-known/oauth-protected-resource/mcp` → `200`, `resource: "https://qlickhub.vercel.app/mcp"`, `authorization_servers: ["https://qlickhub.vercel.app/oauth"]`, `scopes_supported: ["mcp"]`, `bearer_methods_supported: ["header"]`.
- `GET /.well-known/oauth-protected-resource` → `200`.
- `GET /.well-known/oauth-authorization-server/oauth` → `200`, `issuer: "https://qlickhub.vercel.app/oauth"`, `code_challenge_methods_supported: ["S256"]`, `client_id_metadata_document_supported: true`, `authorization_response_iss_parameter_supported: true`.
- `GET /oauth/jwks` → `200` (`keys: 1`, `crv: "P-256"`, tanpa field privat `d`).
- `POST /mcp` tanpa token → `401`, `WWW-Authenticate: Bearer error="invalid_token", ... scope="mcp", resource_metadata="https://qlickhub.vercel.app/.well-known/oauth-protected-resource/mcp"`, `ratelimit: "mcp-api"; r=119; t=300`.
- CIMD `GET /oauth/auth` untuk **Antigravity** (`https://antigravity.google/oauth/client-metadata.json`), **Claude Code** (`https://claude.ai/oauth/claude-code-client-metadata`), dan **Codex** (`https://chatgpt.com/oauth/codex/client.json`) → seluruhnya mengembalikan `303` ke `/oauth/interaction/...` (`200`), cookie `Secure; HttpOnly; SameSite=Lax`, header `Referrer-Policy: same-origin`, token `_csrf`, serta menampilkan `client_id`.

## Sisa E4 sebelum penutupan G5 / G6

- Uji login OAuth interaktif dengan akun Qlick Hub nyata, pemanggilan **10 tool Planner** (`owner`/`po`) + `K4` (`dev`), `publish_feature`, dan baca ulang Feature pada UI web Production melalui client **Antigravity**, **Claude**, dan **Codex**.
