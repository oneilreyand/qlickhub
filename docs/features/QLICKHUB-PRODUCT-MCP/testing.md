# QLICKHUB-PRODUCT-MCP — Tahap 5: Test & Review

**Status:** Belum mulai
**Gerbang:** G5 — verifier independen
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, AUTH-011

| AC     | Phase | Bukti direncanakan                                                | Tercapai    |
| ------ | ----- | ----------------------------------------------------------------- | ----------- |
| AC-1.1 | P1    | E3 token expiry/revoke/audience + E4 login                        | Belum diuji |
| AC-1.2 | P1    | E3 dua Workspace, nonmember, role downgrade, Planner vs Dev/QA    | Belum diuji |
| AC-2.1 | P2    | E2 field errors + E3 no domain write                              | Belum diuji |
| AC-3.1 | P3    | E3 full hierarchy read-back + E4 link/UI                          | Belum diuji |
| AC-3.2 | P3    | E3 concurrent retry, key conflict, response loss setelah commit   | Belum diuji |
| AC-3.3 | P3    | E3 injected transactional failure, 0 partial records              | Belum diuji |
| AC-3.4 | P3    | E3 audit actor/channel, inspeksi log secret-free                  | Belum diuji |
| AC-4.1 | P4    | E4 login, preview, explicit publish di setiap client              | Belum diuji |
| AC-5.1 | P6    | E3 spesialisasi cocok/tidak, tanpa poin (K9 = a)                  | Belum diuji |
| AC-5.2 | P6    | E3 hasil = assignment-preview, tidak memblokir, redaksi AUTH-011  | Belum diuji |
| AC-6.1 | P7    | E3 Dev/QA task terkait vs tidak terkait (403 tanpa isi)           | Belum diuji |
| AC-6.2 | P7    | E3 antrean = my-work-queue per Workspace                          | Belum diuji |
| AC-7.1 | P7    | E3 Owner/Admin vs PO/Dev/QA pada endpoint Leader                  | Belum diuji |
| AC-8.1 | P8a   | E3 transisi status Dev, assignee, 409 claim, audit; E4 client     | Belum diuji |
| AC-8.2 | P8b   | E3 aturan QA executor/reviewer, run/hasil, audit; E4 client       | Belum diuji |
| AC-8.3 | P8a/b | E3 setiap tool write: role/assignee salah → error REST, 0 mutasi  | Belum diuji |
| AC-9.1 | P7    | E2 snapshot katalog + E3 tools/list tanpa tool K6 untuk tiap role | Belum diuji |
| AC-9.2 | P7    | E3 user multi-role lintas Workspace; E4 tools/list_changed        | Belum diuji |

Database/interface tests memakai disposable PostgreSQL dan canonical migrations; fixtures factory
persisten. Tidak mock Sequelize, auth policy, atau internal interfaces. Mock hanya seam eksternal.
Pelaksana mengumpulkan evidence, QA/verifier independen memeriksa sumber primer.
Konfirmasi di percakapan dibuktikan lewat UAT, bukan assertion boolean buatan agent.
UAT client: Tier A (Claude, Codex, Antigravity) wajib per rilis; Tier B (OpenCode, Gemini CLI)
dicatat hasilnya tanpa menjadi syarat rilis. Kesetaraan dengan REST diuji dengan memanggil service
yang sama lewat REST dan MCP untuk aktor yang sama.

## Checklist keamanan dan verifikasi tertunda (audit 2026-12-14)

Detail lengkap dan lokasi kode:
[laporan audit keamanan & multi-agent 2026-12-14](../../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md).
Seluruh butir berikut **belum diuji/diverifikasi**:

- [ ] **Signing key & cookie secret persisten:** `options.signingJwk` dipakai lintas instance dan
      server menolak start (_fail-closed_) bila secret tidak valid pada mode Postgres.
- [ ] **Rate limiting OAuth & `/mcp`:** uji batas login pada environment Preview (non-production)
      serta pembatasan `/mcp`, `/oauth/reg` (DCR), `/oauth/token`, `/oauth/auth`, dan interaksi OAuth.
- [ ] **Proteksi CSRF interaksi OAuth:** uji penolakan POST lintas-origin/tanpa token pada
      `/oauth/interaction/:uid/{login,continue,confirm,abort}`, serta periksa atribut
      `SameSite`/`Secure` cookie `oidc-provider`.
- [ ] **Anti-spoofing consent:** pastikan `consentPage` menampilkan `client_id`/domain asal,
      `redirect_uri`, dan scope yang diminta.
- [ ] **PKCE `S256`-only:** pastikan metode `plain` ditolak pada authorization server.
- [ ] **Keamanan CIMD & SSRF:** verifikasi `oidc-provider` menolak URL metadata ke IP privat,
      loopback, atau metadata cloud dan menerapkan timeout/batas ukuran respons.
- [ ] **Penyimpanan & akses token di PostgreSQL:** pastikan apakah token/kode/refresh token di
      `mcp_spike_oidc_store` disimpan hashed atau plaintext, aktifkan sweeper kedaluwarsa, dan
      nyalakan `ENABLE ROW LEVEL SECURITY` di setiap migrasi tabel OAuth baru sesuai ADR-050 /
      `DATA-007` (`dataApiLockdownMigration`).
- [ ] **Scope, `aud`, & discovery:** pastikan `scopes_supported: ['mcp']` ada di RFC 9728, scope
      `mcp` dicek di resource server, `aud` kosong menghasilkan `401 invalid_token` (bukan
      `TypeError`), serta rewrite root `.well-known` dan path issuer kustom bekerja di Vercel.
- [ ] **Workspace archived & prompt injection (v2/v3):** pastikan tool write menolak mutasi pada
      Workspace archived di service layer dan uji skenario prompt injection pada UAT client.
- [ ] **Kompatibilitas Antigravity & MCP 2026-07-28:** verifikasi key `url`, dukungan
      `.agents/mcp_config.json` pada versi IDE/App target, serta perilaku cache `tools/list` (`K4`).
- [ ] **Audit dependency:** jalankan `npm audit` terhadap `@modelcontextprotocol/*` dan
      `oidc-provider` saat Build/Preview diinstal.

Runtime tests, latency/query measurements, dan client UAT belum dijalankan. Pemeriksaan dokumentasi
serta quality review task docs dicatat di
[laporan v1](../../reports/QLICKHUB_PRODUCT_MCP_DOCS_2026-11-03.md),
[laporan perluasan](../../reports/QLICKHUB_PRODUCT_MCP_ROLES_DOCS_2026-11-18.md), dan
[laporan audit 2026-12-14](../../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md).
Tidak ada hasil MCP yang boleh diinferensikan dari docs:check.
