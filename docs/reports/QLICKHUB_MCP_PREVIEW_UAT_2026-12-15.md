# Qlick Hub Product MCP — UAT Vercel Preview HTTPS S3 & Penutupan Spike (2026-12-15)

## Task

`QLICKHUB-PRODUCT-MCP` — mencatat hasil deployment dan UAT live terhadap Vercel Preview HTTPS pada
branch eksperimental `spike/mcp-oauth-harden-p0` (`f4bcecac`, database `qlickhub-preview`),
penutupan dan pengamanan kembali lingkungan Preview S3, serta paket persetujuan **G0–G2** menuju
**G3 Breakdown** dan implementasi resmi v1 (`ADR-051` & `ADR-052`).

> [!NOTE]
> `origin/main` belum memuat runtime MCP (`apps/api/src/modules/mcp/**` masih khusus branch spike).
> Laporan ini mencatat verifikasi Preview HTTPS (`f4bcecac`), penutupan lingkungan uji sementara,
> dan pemenuhan keputusan G0–G2 sebelum Build resmi dimulai.

## Outcome

1. **Kompatibilitas Vercel Preview HTTPS (`f4bcecac` pada `spike/mcp-oauth-harden-p0`):**
   - `mcpSpikeConfig.ts` disesuaikan agar `VERCEL_ENV === 'preview'` tetap mengaktifkan endpoint
     spike meskipun `NODE_ENV=production` (sedangkan `VERCEL_ENV === 'production'` serta
     `NODE_ENV=production` non-Preview tetap memblokir aktivasi).
   - `mcpAuthServer.ts` menandai cookie OIDC `long` dan `short` dengan atribut `Secure` otomatis
     saat `issuer.protocol === 'https:'` di balik `provider.proxy = true`.
   - Unit test tambahan (`mcpSpikeAuth.test.ts`) dan seluruh test integrasi PostgreSQL lulus
     sebelum push `f4bcecac`.
2. **Verifikasi Live Endpoint & UAT Multi-Agent di Vercel Preview HTTPS (`hnd1` Tokyo):**
   - Target URL Preview: `https://qlickhub-git-spike-mcp-oauth-harden-p0-oneilreyands-projects.vercel.app`
     (deployment `dpl_2AKk75XygDT1nxo8JaS5aGCvtu2t`, DB `qlickhub-preview` dengan `90` migrasi
     terapan sampai `20261208000105-add-bug-sources-and-triage.cjs`, `75` tabel dengan RLS aktif
     termasuk `mcp_spike_oidc_store`, `7` seed user, dan `1` Workspace `Fintech Ecosystem & Core
Banking Platform`).
   - **Discovery & Resource Server:** `GET /v1/health` (`200`),
     `GET /.well-known/oauth-protected-resource/mcp` (`200`, `scopes_supported: ["mcp"]`),
     `GET /.well-known/oauth-authorization-server/oauth` (`200`,
     `client_id_metadata_document_supported: true`, `code_challenge_methods_supported: ["S256"]`,
     `authorization_response_iss_parameter_supported: true`), dan `POST /mcp` tanpa token (`401`
     - header `WWW-Authenticate` + `ratelimit: "mcp-api"`).
   - **DCR, CIMD & Cookie HTTPS:** `POST /oauth/reg` (`201`) serta `/oauth/auth` untuk DCR, Codex
     CIMD (`https://chatgpt.com/oauth/codex/client.json`), dan Antigravity CIMD
     (`https://antigravity.google/oauth/client-metadata.json`) mengembalikan `HTTP/2 303` dengan
     cookie `samesite=lax; secure; httponly`.
   - **Playwright Chrome HTTPS E2E (`owner@assist.id` & `dev.be@assist.id`):**
     - Lulus login, verifikasi layar consent anti-spoofing (`client_id`, `redirect_uri`, penanda
       unverified DCR), parameter `iss` (RFC 9207), token exchange PKCE `S256`, rotasi refresh token,
       dan pemisahan tool per role (`K4`).
     - `owner@assist.id` (`Reyand`, role `owner`): **4 tool** (`get_my_profile`,
       `list_my_workspaces`, `list_my_planner_workspaces`, `get_my_work_queue`),
       `get_my_profile` p50 **`159 ms`** / p95 **`173 ms`**, `list_my_workspaces` **`158 ms`**,
       `get_my_work_queue` **`243 ms`**.
     - `dev.be@assist.id` (`Indra`, role `dev`): **3 tool** (`list_my_planner_workspaces` tidak
       tampil), `get_my_profile` p50 **`157 ms`** / p95 **`187 ms`**, `list_my_workspaces`
       **`168 ms`**, `get_my_work_queue` **`224 ms`**.
   - **Antigravity Desktop (Sesi Live + Uji CIMD Playwright):**
     - Alur penuh CIMD `https://antigravity.google/oauth/client-metadata.json` hingga redirect `303`
       ke `https://antigravity.google/oauth-callback` (`code`, `state`, `iss`) dan
       `POST /oauth/token` = `200 OK` (`access_token`, `refresh_token`) terverifikasi.
     - Koneksi live di **Antigravity Desktop** (`owner@assist.id`) menyimpan 4 schema tool ke cache
       lokal dan memanggil keempat tool (`get_my_profile`, `list_my_workspaces`,
       `list_my_planner_workspaces`, `get_my_work_queue` → `queueRole: planner`, `3` requirement
       work, `6` timeline work) dengan `0` error.
   - **Claude Code CLI (`claude mcp`):**
     - Login OAuth via CIMD (`https://claude.ai/oauth/claude-code-client-metadata`) + `prompt=consent`
       lulus (`✔ Connected`), dan `claude -p` memanggil seluruh 4 tool terhadap Preview HTTPS
       (`9` item antrean PO).
   - **Codex CLI (`codex mcp`):**
     - Login OAuth via CIMD (`https://chatgpt.com/oauth/codex/client.json`) lulus (`enabled / OAuth`),
       dan `codex exec` melewati handshake MCP tanpa error autentikasi (eksekusi model berhenti di
       batas kuota usage OpenAI hingga `18:59`).
   - **Vercel Logs:** tidak ada error server maupun kebocoran token/query SQL pada sampel log Preview.
     Catatan tambahan: login web UI `/v1/auth/login` pada URL alias git-branch menghasilkan `403
UNTRUSTED_ORIGIN` karena `CORS_ORIGIN` Preview belum menyertakan alias git-branch (sedangkan
     URL deployment `VERCEL_URL` lolos `CORS_ORIGIN` dan OAuth `/oauth` berjalan pada origin sendiri).
3. **Penutupan & Pengamanan Kembali S3 Preview (`2026-12-15`):**
   - Vercel Deployment Protection diaktifkan ulang (`vercel project protection enable qlickhub --sso`,
     `prod_deployment_urls_and_all_previews`). Probe `GET /v1/health` Preview kembali menghasilkan
     `HTTP/2 302` → `vercel.com/sso-api`, sedangkan `https://qlickhub.vercel.app/v1/health`
     Production tetap `HTTP/2 200`.
   - Seluruh 8 env var sementara pada `Preview (spike/mcp-oauth-harden-p0)` (`MCP_SPIKE_*`,
     `DATABASE_POOL_MAX`) telah dihapus.
   - Entri uji & token `qlickhub-preview` telah di-logout dan dihapus dari Codex CLI, Claude Code
     CLI, serta Antigravity (`~/.gemini/config/mcp_config.json` dan cache skema lokal).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** `QLICKHUB-PRODUCT-MCP`, jalur **Penuh**. S3 Preview UAT
  menutup fase spike pra-G1/G2; Owner menyetujui G0–G2 beserta Approval Window dokumentasi &
  aktivasi ADR pada 2026-12-15 (`ok jalankan`).
- **Work Readiness Assessment:** WRA PR dokumen S3 + G0–G2 = **4/16, `Ready`** (hanya dokumen,
  ADR, `Architecture §6D`, `POLICY_REGISTRY.md`, dan `quality/tier2-paths.txt`; tanpa perubahan kode
  runtime atau migrasi). Implementasi Production **menunggu pemecahan G3 (`WRA ≤ 8/16` per
  phase)**.
- **AC-to-evidence matrix (S3 Vercel Preview HTTPS + Docs/Governance):**

| Lingkup                                                                        | Level bukti | Bukti primer & lingkungan                                                                                                                                                                                                  | Status                           |
| ------------------------------------------------------------------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Build & test `f4bcecac` (`VERCEL_ENV=preview` + cookie `Secure`)               | E2 / E3     | `npm --prefix apps/api run build` (0); unit `15/15` (`0` skipped); DB bersih `qlickhub_mcp_preview_prep_tmp`: `mcpSpikeTools` `7/7`, `mcpSpikeOAuth (memory)` `6/6` (`2` skip), `(postgres)` `8/8` (`0` fail, `0` skipped) | Pass                             |
| UAT live HTTPS Preview (`Antigravity`, `Claude Code`, `Codex`, `Chrome`)       | E3 / E4     | Live `200`/`201`/`303`/`401` probe, Antigravity Desktop `4/4` tool, Claude Code `4/4` tool, Codex OAuth login `OAuth`, Playwright Chrome `owner` (`159/173 ms`) & `dev.be` (`157/187 ms`)                                  | Pass (Tier A CLI/Desktop/Chrome) |
| Lockdown pasca-S3                                                              | E4          | `vercel project protection enable --sso` + probe Preview `302` + Prod `200` + `vercel env rm` (`8` var)                                                                                                                    | Pass                             |
| Validasi dokumentasi & Tier 2 (`docs:check`, `docs:completeness`, `checkSdlc`) | E2          | Output pada `docs/mcp-s3-report-g2-acceptance`                                                                                                                                                                             | Pass                             |

## Syarat Wajib Sebelum Build & Rilis Production (Masuk G3 Breakdown)

1. **Rate limiter terdistribusi PostgreSQL:** Pindahkan pembatas `/oauth` & `/mcp` dari store memory
   per-instance di `createMcpRateLimiter` ke store PostgreSQL lintas instance Vercel.
2. **Skema Production resmi & cleanup `expires_at`:** Buat migrasi Sequelize kanonikal non-spike
   dengan `ENABLE ROW LEVEL SECURITY` (`ADR-050` / `DATA-007`) serta mekanisme pembersihan baris
   `expires_at` kedaluwarsa. _(Catatan: DB Production saat ini masih memiliki tabel kosong ber-RLS
   `mcp_spike_oidc_store` dari sesi awal yang tidak dipakai kode `main`, dan perlu ditangani sebelum
   atau saat migrasi resmi P1a.)_
3. **Kesenjangan UAT yang masih harus diuji saat Build/Staging:** Klien `Claude Web/Desktop`
   (`claude.ai`), klien Tier B (`OpenCode`, `Gemini CLI`), serta perilaku `notifications/tools/list_changed`
   / cache `tools/list` (`K4`) saat role membership berubah.
4. **Proteksi Tier 2:** `apps/api/src/modules/mcp/**` ditambahkan ke `quality/tier2-paths.txt` mulai
   PR ini sehingga seluruh implementasi MCP nantinya wajib review `owner-approved` (`ADR-028`).

## Validation

Verifikasi kode spike `f4bcecac` (Node `24.15.0`):

- `prettier --check` & `eslint` (3 file): exit `0`
- `npm --prefix apps/api run build`: exit `0`
- `mcpSpikeAuth.test.js` + `mcpSpikeVercelRewrite.test.js`: `15/15` pass (`0` fail, `0` skipped)
- `mcpSpikeTools.integration.test.js` (`qlickhub_mcp_preview_prep_tmp`): `7/7` pass
- `mcpSpikeOAuth.integration.test.js` (`memory`): `6/6` pass (`2` skipped khusus Postgres)
- `mcpSpikeOAuth.integration.test.js` (`postgres`): `8/8` pass (`0` fail, `0` skipped)

Validasi dokumentasi pada branch PR ini (`docs/mcp-s3-report-g2-acceptance`) dicatat bersama
pemeriksaan `docs:check`, `docsys`, `sdlc:check`, dan `tier:check`.
