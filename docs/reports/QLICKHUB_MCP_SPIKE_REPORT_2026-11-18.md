# QLICKHUB-PRODUCT-MCP — Laporan spike OAuth dan hosting (berjalan)

**Status:** S0 selesai, 2026-11-18. Diarsipkan ke `docs/reports/` dari salinan lokal
`Claude outputs/QLICKHUB_MCP_SPIKE_REPORT.md` pada 2026-12-15 (isi historis S0 dipertahankan).
Catatan: `spike/mcp-oauth` kemudian menambahkan prototipe S1–S3 dan temuan keamanan terbaru dicatat
pada [audit 2026-12-14](QLICKHUB_MCP_AUDIT_2026-12-14.md).
**Rencana:** `docs/plans/QLICKHUB_MCP_OAUTH_HOSTING_SPIKE_PLAN.md` (PR #144)
**Worktree spike:** `.worktrees/wt-mcp-roles/.worktrees/wt-mcp-spike`, branch `spike/mcp-oauth` dari
`origin/main` @ `06d2ebde`. Dibuat oleh Owner.

## S0 — Desk review

### Dukungan registrasi client per klien

| Klien                         | Urutan registrasi                                                                                            | Callback                                                                                                                      | Catatan                                                                                                                     | Sumber                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Claude (web, desktop, mobile) | CIMD bila server mengiklankan `client_id_metadata_document_supported` dan auth method `none`; selain itu DCR | `https://claude.ai/api/mcp/auth_callback`                                                                                     | Wajib 401 + `WWW-Authenticate`, PKCE S256, rotasi refresh, OAuth menjawab ≤10 detik, dapat dijangkau dari `160.79.104.0/21` | Dokumentasi autentikasi connector Claude |
| Claude Code                   | Sama, dengan loopback                                                                                        | Loopback port bebas                                                                                                           | Port diabaikan saat mencocokkan `localhost`/`127.0.0.1`                                                                     | Sama                                     |
| Codex                         | Client ID terkonfigurasi → CIMD (callback loopback) → DCR                                                    | `http://127.0.0.1/callback`, port aktif disisipkan                                                                            | Memvalidasi `iss`; server wajib menerima port loopback variabel (RFC 8252)                                                  | Dokumentasi MCP Codex                    |
| Antigravity                   | Kredensial manual → CIMD → DCR                                                                               | CIMD: client ID `https://antigravity.google/oauth/client-metadata.json`, redirect `https://antigravity.google/oauth-callback` | CIMD butuh IDE ≥2.6.0; di App, kode otorisasi ditempel manual; hanya Streamable HTTP; tool baru default mode Ask            | Dokumentasi MCP Antigravity              |
| OpenCode                      | `client_id` → CIMD → DCR                                                                                     | Loopback port bebas                                                                                                           | `redirect_uri` kustom mematikan CIMD                                                                                        | Dokumentasi MCP OpenCode                 |
| Gemini CLI                    | DCR atau `clientId`; CIMD tidak disebut                                                                      | `http://localhost:<port acak>/oauth/callback`                                                                                 | Pakai field `httpUrl` untuk Streamable HTTP; butuh browser lokal                                                            | Dokumentasi MCP Gemini CLI               |

**Kesimpulan registrasi (Q4, sementara):** server harus mendukung CIMD dan DCR. CIMD dipakai Claude,
Codex, Antigravity, dan OpenCode; DCR masih dibutuhkan Gemini CLI walau dinyatakan deprecated di
MCP 2026-07-28. Metadata wajib mengiklankan PKCE S256, auth method `none`, dukungan CIMD, dan parameter
`iss` (RFC 9207). Redirect loopback harus menerima port apa pun.

### Library authorization server (opsi A)

`oidc-provider` 9.15.0 (MIT, dirilis 2026-11-13; diperiksa dari paket npm):

- Tersedia: PKCE S256, DCR (`features.registration`), resource indicators (`features.resourceIndicators`),
  revocation (`features.revocation`), parameter `iss` di respons otorisasi, rotasi refresh token.
- CIMD tersedia (`features.clientIdMetadataDocument`, metadata `client_id_metadata_document_supported`),
  tetapi masih **eksperimental** (draft-03) dan wajib di-`ack`. Ada risiko perubahan saat draft
  berganti.
- Berbasis Koa; dapat dipasang di Express lewat `provider.callback()`. Login memakai mekanisme
  interaction, sehingga halaman login dan persetujuan Qlick Hub dapat dipakai ulang.
- **Butuh adapter persistensi** untuk grant, kode otorisasi, dan refresh token. Adapter memori hanya
  untuk pengembangan. Di Vercel, kode otorisasi bisa diterbitkan oleh satu instance dan ditukar di
  instance lain, sehingga S3 (Preview) butuh penyimpanan bersama.

**Dampak ke rencana:** asumsi rencana "token ditandatangani, tanpa tabel" hanya berlaku untuk S2 di
Local (adapter memori). Untuk S3 di Preview perlu keputusan Owner, sesuai stop condition rencana:
(a) tabel spike additive di database Preview, (b) penyimpanan Redis terpisah untuk Preview, atau
(c) authorization server minimal buatan sendiri dengan kode/token stateless (tanpa deteksi reuse
refresh token, hanya untuk spike).

SDK MCP v2 juga menyediakan provider/router auth di paket `@modelcontextprotocol/server-legacy`.
Paket itu berlabel legacy, sehingga hanya dibandingkan, tidak dipilih sebagai dasar.

### SDK dan runtime

- `@modelcontextprotocol/server` 2.4.0, `@modelcontextprotocol/node` 2.1.2, `@modelcontextprotocol/express`
  2.0.2 (Apache-2.0, Node ≥20). `createMcpHandler` melayani klien 2025-era dan 2026-07-28.
- Shell perangkat: Node 22.23.4 dan registry npm dapat dijangkau. Repo menetapkan Node 24 (`.nvmrc`)
  tanpa `engine-strict`, sehingga `npm ci` berjalan dengan peringatan. Hasil spike di Node 22 dicatat
  apa adanya; pengukuran Preview memakai runtime Vercel.

### Provider terkelola (opsi B) dan Supabase (opsi C)

- **WorkOS AuthKit Standalone Connect** cocok dengan "tetap memakai login sendiri": AuthKit menjadi
  authorization server, mengarahkan user ke Login URI Qlick Hub dengan `external_auth_id`, lalu
  Qlick Hub memanggil API completion dengan ID, email, dan nama user. CIMD didukung; DCR tidak disebut
  di halaman tersebut (risiko untuk Gemini CLI). Token diverifikasi lewat JWKS. Mencabut sesi Qlick Hub
  tidak mencabut otorisasi Connect. AuthKit gratis sampai 1 juta MAU; harga Connect tidak tercantum
  (perlu sales). Data identitas user dikirim ke WorkOS.
- **Supabase Auth OAuth Server**: butuh memindahkan seluruh user ke Supabase Auth. Tidak dilanjutkan.

### Rekomendasi setelah S0

Lanjut S1 (endpoint MCP lokal) dan S2 dengan opsi A memakai `oidc-provider`. Opsi B dipertahankan
sebagai pembanding; prototipe B hanya bila A gagal atau Owner memintanya, karena membutuhkan akun
WorkOS. Keputusan penyimpanan untuk S3 diminta ke Owner sebelum S3 dimulai.

### Sumber

- Claude connectors — Authentication: https://www.claude.com/docs/connectors/building/authentication
- Codex MCP: https://learn.chatgpt.com/docs/extend/mcp?set=cli
- Antigravity MCP: https://antigravity.google/docs/mcp.md
- OpenCode MCP servers: https://opencode.ai/docs/mcp-servers
- Gemini CLI MCP servers: https://geminicli.com/docs/tools/mcp-server/
- MCP 2026-07-28 changelog: https://modelcontextprotocol.io/specification/2026-07-28/changelog.md
- TypeScript SDK, Supporting 2026-07-28: https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28
- WorkOS Standalone Connect: https://workos.com/docs/authkit/connect/standalone
- WorkOS pricing: https://workos.com/pricing.md
- Supabase MCP Authentication: https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication
- `oidc-provider` 9.15.0, paket npm (diperiksa langsung: `lib/helpers/features.js`, `lib/actions/discovery.js`)
