# ADR-051 — Server OAuth 2.1 MCP, Hosting Express, dan Batas Hardening

- **Status:** Proposed — draf pasca-spike S0/S3 dan audit 2026-12-14; belum berlaku / menunggu persetujuan Owner pada gerbang G1/G2
- **Date:** 2026-12-15
- **Decision owner:** Owner
- **Feature:** [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md)
- **Applicable Policy IDs:** `AUTH-001`, `AUTH-002`, `AUTH-011`, `DATA-001`, `DATA-007`, `AI-006`, `AI-013`, `AI-020`, `TEST-001`

## Context

`QLICKHUB-PRODUCT-MCP` membutuhkan satu endpoint MCP dan OAuth 2.1 bagi seluruh role dari client Codex, Claude, Antigravity (Tier A) serta OpenCode dan Gemini CLI (Tier B). Setiap pengguna harus masuk memakai akun Qlick Hub pribadinya tanpa memindahkan seluruh sistem auth ke Supabase Auth, tanpa mengonsumsi kuota `MAX_CONCURRENT_SESSIONS = 5` pada sesi web, dan tanpa menduplikasi otorisasi atau business rule di luar backend service.

Desk review S0 ([laporan spike](../reports/QLICKHUB_MCP_SPIKE_REPORT_2026-11-18.md)), audit keamanan 2026-12-14 ([laporan audit](../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md)), serta hardening dan UAT lokal pada branch `spike/mcp-oauth-harden-p0` (`66c6324`, `0344a52`, `5b6456fb`; [laporan UAT lokal](../reports/QLICKHUB_MCP_LOCAL_UAT_2026-12-15.md)) menghasilkan kandidat arsitektur berikut beserta syarat yang belum selesai sebelum Preview/Build.

## Decision (Proposed)

1. **Hosting MCP di Express API (`apps/api`):**
   Endpoint `/mcp` di-host di dalam `apps/api` menggunakan transport Streamable HTTP stateless (`@modelcontextprotocol/server` + `@modelcontextprotocol/node`, `createMcpHandler(..., { legacy: 'stateless', responseMode: 'json' })`) dan rewrite `.well-known` root pada konfigurasi Vercel agar metadata RFC 9728 / RFC 8414 dapat dijangkau client. Tool memanggil backend service dan policy yang sama dengan REST API tanpa akses database paralel.
2. **OAuth 2.1 Authorization Server dengan `oidc-provider` + Persistensi PostgreSQL:**
   Alur OAuth dipasang pada `/oauth` menggunakan `oidc-provider` dan adapter PostgreSQL bersama (`mcp_spike_oidc_store` untuk spike, atau tabel produksi bernamakan final yang wajib mengaktifkan `ENABLE ROW LEVEL SECURITY` sesuai `ADR-050` / `DATA-007`). Adapter memory hanya dipakai di test/development terisolasi karena token dan kode otorisasi tidak berbagi state antar instance serverless Vercel.
3. **Registrasi Client Hybrid (CIMD + DCR) dan Keamanan Protokol:**
   - Mendukung CIMD (`client_id_metadata_document_supported`) bagi Codex, Claude, Antigravity, dan OpenCode, serta Dynamic Client Registration (DCR) bagi client yang membutuhkannya (mis. Gemini CLI).
   - Menegakkan PKCE `S256`-only, auth method `none` / public client sesuai profil MCP, parameter `iss` (RFC 9207), Resource Indicators + audience binding (`aud`), scope eksplisit `mcp`, dan redirect URI loopback dengan port bebas (RFC 8252).
   - Fetch metadata CIMD memakai batas SSRF/timeout yang terverifikasi pada paket `oidc-provider@9.15.0` (`AbortSignal.timeout(2500)`, batas payload `5 * 1024` byte, `redirect: 'manual'`, pemblokiran special-use IP via `undici` dispatcher).
4. **Hardening Wajib Sebelum Preview Publik dan Build:**
   - `signingJwk` (ES256 tetap) dan `cookieSecret` wajib bersifat **fail-closed** (tidak boleh fallback ke secret acak saat store PostgreSQL aktif).
   - Rate limiter khusus OAuth & `/mcp` wajib aktif pada **Preview dan Production**, terpisah dari `loginRateLimiter` yang nonaktif di lingkungan non-production.
   - Seluruh form interaksi (`POST /oauth/interaction/:uid/{login,continue,confirm,abort}`) wajib dilindungi token anti-CSRF HMAC, pemeriksaan `Origin`, `Referrer-Policy: same-origin`, dan cookie `HttpOnly` + `SameSite`.
   - Halaman consent wajib menampilkan identitas teknis client (`client_id`/domain asal, status unverified DCR vs CIMD), `redirect_uri`, dan scope yang diminta untuk mencegah spoofing nama client.
   - Adapter PostgreSQL tidak boleh menyimpan `jti` mentah di dalam JSONB `payload` untuk `AccessToken`, `RefreshToken`, maupun `AuthorizationCode` (ID baris memakai hash token), dan query token store wajib berjalan dengan `logging: false`.
   - Login interaksi OAuth tidak memanggil `sessionManager.createSession()` agar batas sesi web pengguna tetap terisolasi.
5. **Evaluasi Proteksi Review Tier 2 (`quality/tier2-paths.txt`):**
   Sebelum phase Build `QLICKHUB-PRODUCT-MCP` dimulai, Owner dan Engineering mengevaluasi penambahan `apps/api/src/modules/mcp/**` ke `quality/tier2-paths.txt` (`AI-020` / `ADR-028`) karena modul ini memegang permukaan autentikasi OAuth, token store, dan pemanggilan service backend.

## Alternatives and consequences

- **WorkOS AuthKit Standalone Connect (Alternatif B):** Mempertahankan login Qlick Hub via `external_auth_id` dan mengurangi pemeliharaan protokol OIDC/CIMD, tetapi menambah ketergantungan vendor pihak ketiga, mengirim identitas pengguna ke WorkOS, tidak otomatis mencabut otorisasi Connect saat sesi Qlick Hub dicabut, dan dukungan DCR untuk Gemini CLI belum terkonfirmasi pada dokumentasi Connect.
- **Supabase Auth OAuth Server (Alternatif C):** Ditolak karena mewajibkan migrasi seluruh user Qlick Hub ke Supabase Auth.
- **Microservice MCP terpisah:** Memberi isolasi deployment, tetapi menambah duplikasi autentikasi internal, kontrak, dan koneksi PostgreSQL. Pilihan Express lebih hemat untuk v1 sambil memantau batas timeout/latency serverless di Vercel Preview.
- **Konsekuensi dan syarat sebelum ADR ini berstatus Accepted / sebelum Build:**
  1. Deployment dan UAT **Vercel Preview** dengan HTTPS nyata masih belum dijalankan dan wajib lulus sebelum G2/G3 penuh.
  2. UAT login nyata **Antigravity desktop** dan **Claude Code / Claude Web** masih belum terverifikasi end-to-end (baru Codex CLI `codex exec`, browser Chrome lewat Playwright, dan probe awal endpoint Antigravity via `curl`).
  3. Ketergantungan `oidc-provider` pada `features.clientIdMetadataDocument` masih bersifat eksperimental (`draft-03`) sehingga pembaruan draft serta kompatibilitas `tools/list` (`K4`) dengan spesifikasi MCP 2026-07-28 tetap harus dipantau.
  4. Job/mekanisme cleanup baris `expires_at` pada tabel OIDC serta penegakan rule Workspace terarsip di service/policy layer (untuk tool write v3) wajib masuk breakdown G3 sebelum implementasi fitur v1–v3.
