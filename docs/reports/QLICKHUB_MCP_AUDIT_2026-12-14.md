# Qlick Hub Product MCP — Audit Keamanan & Multi-Agent (2026-12-14)

## Task

`QLICKHUB-PRODUCT-MCP` — catat hasil audit read-only penerapan MCP untuk multi-agent (Claude,
Codex, Antigravity; plus Tier B OpenCode dan Gemini CLI), audit kerentanan kode spike
`spike/mcp-oauth`, drift dokumentasi/governance, serta audit konfigurasi MCP lokal antar-agent.

## Outcome

Seluruh temuan audit 2026-12-14 tercatat di repositori (tanpa perubahan kode, migrasi, SSoT, atau
policy aktif):

- **Production saat ini (`origin/main` @ `796bfb1e`):** aman dari risiko MCP karena runtime MCP
  **belum di-merge dan belum aktif**, serta `spike/mcp-oauth` memblokir aktivasi saat
  `NODE_ENV=production` atau `VERCEL_ENV=production`.
- **Prototipe `spike/mcp-oauth` (`d83a0fac` / `e8b840b8`):** **belum aman untuk publik/Production**;
  tercatat blocker P0–P1 dan daftar pemeriksaan yang belum diverifikasi.
- **Dokumentasi `QLICKHUB-PRODUCT-MCP`:** `setup.md` disesuaikan ke key `url` untuk Antigravity
  dengan catatan verifikasi `.agents/mcp_config.json`; `breakdown.md`, `testing.md`, `README.md`,
  dan item existing `QLICKHUB-PRODUCT-MCP` di `TODO.md` ditautkan ke laporan ini.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Feature Penuh, tahap 0–3 tetap **Draft**; task ini hanya
  pencatatan dokumentasi audit di dalam [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Work Readiness Assessment:** 2/16, `Ready` — requirement 1, ketersinggungan 1, lapisan/data/
  authorization/contract/validasi/eksternal 0 (hanya dokumen, validasi statis lokal). WRA
  implementasi tetap 13/16, `Blocked`.
- **User plan approval:** Owner memilih **`opsi a`** pada chat 2026-12-15 untuk rencana dan Approval
  Window pencatatan temuan audit 2026-12-14.
- **Approval Window / high-risk decisions:** Task `QLICKHUB-PRODUCT-MCP` (audit docs); baseline
  awal `origin/main` @ `6ec2db01`, di-fast-forward ke `796bfb1e` sebelum PR (setelah Owner memilih
  `opsi 1` pada 2026-12-15); worktree `.worktrees/wt-mcp-audit`, branch `docs/mcp-audit-findings`.
  Path diizinkan: laporan ini, item MCP di `TODO.md`, serta `README.md`, `breakdown.md`,
  `testing.md`, dan `setup.md` pada `docs/features/QLICKHUB-PRODUCT-MCP/`. Tidak mencakup kode,
  migrasi, `POLICY_REGISTRY.md`, SSoT, `quality/tier2-paths.txt`, branch `codex/prd-mermaid-studio`,
  `spike/mcp-oauth`, push langsung ke `main`, atau deploy. Berlaku sampai 2026-12-15 23:59 WIB.
- **Agent capability and access:** Inspeksi read-only terhadap `origin/main` (`6ec2db01`), branch
  `spike/mcp-oauth` (`d83a0fac`), working tree lokal `codex/prd-mermaid-studio` (`e9fe34c1`),
  laporan S0 lokal `Claude outputs/QLICKHUB_MCP_SPIKE_REPORT.md`, panduan kustomisasi bawaan
  Antigravity (`agy-customizations/docs/mcp_servers.md`), dan nama server pada config MCP global
  lokal (tanpa membaca nilai env/token/secret). `oidc-provider` tidak terpasang di `node_modules`
  lokal sehingga default internal paket tersebut dan `npm audit` belum diverifikasi. Tidak ada tes
  runtime PostgreSQL, Preview, atau UAT client yang dijalankan.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                | Verification status                     |
| -------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------- | --------------------------------------- |
| AC-1                 | E1 / E1                                    | Seluruh temuan keamanan, drift docs, item belum diverifikasi, dan audit lokal tercatat di bawah | Accepted pada review pelaksana          |
| AC-2                 | E1 / E1                                    | `git diff TODO.md` di worktree ini + verifikasi `TODO.md` repo utama tidak berubah              | Accepted pada review pelaksana          |
| AC-3                 | E2 / E2                                    | `docs:check`, `docs:completeness`, dan `prettier --check` pada berkas yang diubah               | Accepted oleh pemeriksaan deterministik |

- **Evidence outcomes:** Dicatat pada bagian `Validation` di bawah.
- **Change Impact Map:** Documentation-only. Berkas yang terdampak terbatas pada laporan ini, satu
  entri existing `QLICKHUB-PRODUCT-MCP` di `TODO.md`, serta `README.md`, `breakdown.md`,
  `testing.md`, dan `setup.md` di folder Feature MCP. Tidak ada dampak runtime, kontrak executable,
  authorization aktif, UI, migrasi, atau deployment.
- **Decision Snapshot:** Opsi A (dipilih Owner): worktree baru dari `origin/main` + laporan audit +
  update `TODO.md` & dokumen Feature MCP — menjaga perubahan lokal `codex/prd-mermaid-studio` tetap
  utuh dan menghindari duplikasi TODO. Opsi B (`TODO.md` saja) dinilai terlalu sempit; Opsi C
  (catatan lokal saja) tidak masuk repo bersama.
- **Agent handoff and independent verification:** Belum ada verifier independen. Sumber primer:
  commit `origin/main` @ `6ec2db01`, `spike/mcp-oauth` @ `d83a0fac` (`b44c8fd2`, `e8b840b8`),
  `quality/tier2-paths.txt`, serta output pemeriksaan dokumen pada bagian `Validation`.
- **Quality review:** Reuse — memperbarui entri existing `QLICKHUB-PRODUCT-MCP` di `TODO.md` tanpa
  duplikasi. Duplikasi — detail lengkap disimpan sekali di laporan ini; `TODO.md`, `breakdown.md`,
  dan `testing.md` hanya memuat ringkasan + tautan. Usang — key `"serverUrl"` pada `setup.md`
  diganti menjadi `"url"`; klaim `.agents/mcp_config.json` ditandai perlu verifikasi. Regresi —
  none found (tidak ada kode berubah).
- **Cross-layer quality gates:** N/A; tidak ada perubahan UI, data access, performa, atau model AI.

## Source of truth and impact

- **Applicable SSoT:** [Architecture](../../docs/1_ARCHITECTURE.md),
  [Workflow](../../docs/2_WORKFLOW_AND_ROLES.md),
  [Agent Guidelines](../../docs/4_AGENT_DEV_GUIDELINES.md),
  ADR-036, ADR-038, ADR-043, ADR-044, ADR-045.
- **Policy IDs:** `DOC-002`, `DOC-004`, `DOC-005`, `DOC-006`, `SDLC-001`, `AUTH-001`, `AUTH-002`,
  `AUTH-011`, `DATA-007`, `AI-001`, `AI-013`, `AI-020`, `TEST-001`.
- **Data/interface impact:** None.
- **Authorization impact:** None (hanya dokumentasi audit; `quality/tier2-paths.txt` tidak diubah).
- **Migration risk:** None.

## Temuan audit (2026-12-14)

### 1. Ringkasan arsitektur & cakupan multi-agent

- **Product MCP (`origin/main`):** PR #144 (`cc437503`) sudah menggabungkan rancangan semua role
  (v1 Planner, v2 baca semua role + Leader, v3 tulis Dev/QA) dengan `K1–K10` diputuskan Owner
  (2026-11-18). Belum ada kode runtime di `apps/api/src/modules/mcp/` pada `origin/main`.
- **Prototipe (`spike/mcp-oauth` @ `d83a0fac`):** Endpoint stateless `/mcp` memakai
  `@modelcontextprotocol/server` (`^2.4.0`) + `@modelcontextprotocol/node` (`^2.1.2`)
  (`createMcpHandler(..., { legacy: 'stateless', responseMode: 'json' })`), server OAuth 2.1
  `oidc-provider` (`^9.15.0`) + Postgres store `mcp_spike_oidc_store`, dan `vercel.json` rewrites.
- **Isolasi sesi login:** OAuth login di `mcpAuthServer.ts` sengaja tidak memanggil
  `sessionManager.createSession()`, sehingga tidak menggusur batas `MAX_CONCURRENT_SESSIONS = 5`
  di `apps/api/src/modules/auth/sessionManager.ts`.
- **Fondasi reuse:** `ADR-036` mendukung actor `user`/`agent` dan `via: 'mcp'` pada
  `featureSpecs`; `mcpServerFactory.ts` memanggil `workspaceService` dan `workQueueService`
  langsung.

### 2. Kerentanan & celah pada `spike/mcp-oauth` (`e8b840b8`)

| Severity                        | Temuan                                                                                        | Bukti (`spike/mcp-oauth` / repo)                                                                               | Dampak & tindak lanjut                                                                                                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tinggi**                      | `loginRateLimiter` di-skip saat non-production                                                | `apps/api/src/http/middleware/rateLimit.ts:34-35`; spike aktif hanya saat non-production (`mcpSpikeConfig.ts`) | Login brute-force di Preview publik tanpa batas; buat limiter khusus OAuth yang aktif di Preview & Production.                                                                                                     |
| **Tinggi**                      | Tidak ada rate limit pada `/mcp` dan endpoint OAuth utama                                     | `apps/api/src/app.ts:63,72,74,105` (mount sebelum `apiRateLimiter`)                                            | DCR terbuka (`/oauth/reg`), `/oauth/token`, `/oauth/auth`, dan `/mcp` rawan abuse/spam DB; pasang limiter per IP dan client/user.                                                                                  |
| **Tinggi**                      | Form interaksi OAuth di luar `enforceTrustedOrigin` tanpa token anti-CSRF                     | `apps/api/src/app.ts:63,74`, `apps/api/src/modules/mcp/mcpInteractionViews.ts`                                 | Tambah token CSRF eksplisit pada `POST .../login`, `.../continue`, `.../confirm`, `.../abort` dan verifikasi `SameSite` cookie.                                                                                    |
| **Tinggi**                      | `options.signingJwk` diabaikan; `cookieSecret` fallback acak                                  | `apps/api/src/modules/mcp/mcpAuthServer.ts:66,76` (`app.ts:59` sudah meneruskan `signingJwk`)                  | Token/ID token & cookie tidak konsisten lintas instance Vercel atau cold start; wajib pakai key tetap dan _fail-closed_ pada mode Postgres.                                                                        |
| **Tinggi** _(saat v2/v3 aktif)_ | Risiko prompt injection & _confused deputy_                                                   | `authorization.md`, `K3 = a` (backend tidak bisa membuktikan konfirmasi percakapan user)                       | Konten komentar/Task/Bug tak tepercaya dapat menginstruksikan LLM memanggil tool write; batasi scope, pertahankan konfirmasi client (default Ask), validasi backend, dan evaluasi approval UI untuk aksi sensitif. |
| **Sedang**                      | `consentPage` rentan spoofing nama client DCR                                                 | `apps/api/src/modules/mcp/mcpAuthServer.ts:148-150,173,183`, `mcpInteractionViews.ts`                          | Tampilkan `client_id`/domain asal, `redirect_uri`, dan scope yang diminta, bukan hanya `clientName` bebas.                                                                                                         |
| **Sedang**                      | DCR terbuka, CIMD eksperimental (`draft-03`), & monkey-patch prototype global                 | `apps/api/src/modules/mcp/mcpAuthServer.ts:107,109,132-136`                                                    | Verifikasi proteksi SSRF/timeout saat fetch URL CIMD; isolasi perilaku `redirectUriAllowed` agar tidak memodifikasi prototype global.                                                                              |
| **Sedang**                      | Tabel `mcp_spike_oidc_store` tanpa RLS di migrasinya                                          | `apps/api/src/db/migrations/20261119190000-spike-mcp-oidc-store.cjs`                                           | PR #172 (`ADR-050` / `DATA-007`) kini sudah mengunci default privilege & tabel existing di `origin/main`, tetapi mewajibkan `ENABLE ROW LEVEL SECURITY` di setiap migrasi tabel baru (`dataApiLockdownMigration`). |
| **Sedang**                      | `/mcp` di-mount sebelum `rejectArchivedWorkspaceMutation`                                     | `apps/api/src/app.ts:72,106`                                                                                   | Saat tool write v3 ditambahkan, aturan Workspace archived wajib ditegakkan di service/policy layer.                                                                                                                |
| **Sedang**                      | Path `/oauth` hardcoded & rewrite root `.well-known` belum tercakup                           | `apps/api/src/modules/mcp/mcpAuthServer.ts:289`, `vercel.json` (branch spike)                                  | Path issuer kustom tidak cocok dengan discovery RFC 8414 hardcoded; rewrite hanya `/:path*`, belum path tanpa trailing segment.                                                                                    |
| **Rendah**                      | RFC 9728 tanpa `scopes_supported`; `aud` defensif lemah; tidak ada sweeper DB; komentar usang | `mcpRoutes.ts:33-40`, `mcpAuthServer.ts:21,312`, `mcpOidcPostgresAdapter.ts`                                   | Tambah `scopes_supported: ['mcp']` & cek scope; tangani `aud` kosong sebagai `OAuthError(InvalidToken)`; tambah cleanup `expires_at`; perbarui komentar adapter.                                                   |

### 3. Kontrol keamanan yang sudah baik di `spike/mcp-oauth`

- **SQL injection:** query `mcpOidcPostgresAdapter.ts` memakai parameter binding dan literal union
  nama kolom (`'id' | 'uid' | 'user_code'`).
- **XSS & clickjacking:** `mcpInteractionViews.ts` meng-escape HTML (`escapeHtml`), dengan CSP
  `default-src 'none'`, `frame-ancestors 'none'`, dan `base-uri 'none'`.
- **OAuth 2.1 dasar:** PKCE wajib (`required: () => true`), `rotateRefreshToken: true`,
  `devInteractions: false`, binding `audience` lewat `resourceIndicators`.
- **Token dev S1:** perbandingan memakai `timingSafeEqual`.
- **Soft-delete & error sanitization:** `UserModel` memakai `paranoid: true`
  (`apps/api/src/db/models/user.ts:88`); `failure()` di `mcpServerFactory.ts` menyembunyikan stack
  trace dan pesan error internal.
- **Hygiene repo:** `.playwright-mcp/` sudah masuk `.gitignore` dan tidak ter-track Git.

### 4. Item yang belum diverifikasi secara langsung

Karena `oidc-provider` tidak terpasang di `node_modules` lokal saat audit, hal berikut belum bisa
dinyatakan aman:

1. Default `SameSite` / `Secure` cookie interaksi `oidc-provider`.
2. Apakah PKCE menolak metode `plain` (harus `S256`-only).
3. Proteksi SSRF/timeout/batas ukuran respons saat fetch URL metadata CIMD.
4. Apakah token, refresh token, dan authorization code disimpan hashed atau plaintext di
   `mcp_spike_oidc_store`.
5. `npm audit` untuk CVE pada `@modelcontextprotocol/*` dan `oidc-provider`.
6. UAT live S3 Preview (Claude Web/Desktop/Code, Codex, Antigravity, OpenCode, Gemini CLI), cold
   start Vercel, serta pencabutan grant dan role downgrade ≤1 request.

### 5. Drift dokumentasi & governance

- **Antigravity `setup.md`:** sebelumnya memakai `"serverUrl"` (diperbaiki ke `"url"` pada PR/task
  ini; `serverUrl` hanya legacy key menurut panduan bawaan Antigravity
  `agy-customizations/docs/mcp_servers.md`). Klaim `.agents/mcp_config.json` sebagai Workspace config
  tidak tercantum di panduan bawaan tersebut (yang hanya menyebut global
  `~/.gemini/config/mcp_config.json` dan plugin `plugins/<plugin_name>/mcp_config.json`), sehingga
  ditandai wajib diverifikasi saat UAT.
- **Laporan spike S0 belum masuk `origin/main`:** `Claude outputs/QLICKHUB_MCP_SPIKE_REPORT.md`
  masih hanya berada di folder lokal tak terlacak.
- **Konflik `AI-001` & `K4`:** ADR + pembaruan SSoT untuk konfirmasi agent (`K3 = a`) belum
  dibuat; kompatibilitas filter `tools/list` dinamis (`K4`) terhadap revisi MCP 2026-07-28 belum
  diuji pada UAT client.
- **Tier 2 (`quality/tier2-paths.txt`):** belum mencakup `apps/api/src/modules/mcp/**`; perlu
  dievaluasi Owner saat implementasi Build dimulai.
- **Drift branch lokal:** working tree repo utama saat audit berada di `codex/prd-mermaid-studio`
  (`e9fe34c1`), tertinggal 128 commit dari `origin/main` (`6ec2db01`).

### 6. Audit konfigurasi MCP dev lokal (nama server saja; nilai/env/token tidak dibaca)

| Agent       | Lokasi config global                           | Server terdaftar                                                                                           | Ada `qlickhub`? | Config di repo?           |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------- | ------------------------- |
| Antigravity | `~/.gemini/config/mcp_config.json`             | `playwright`, `google-sheets`, `notebooks`, `data-agent-kit`                                               | Tidak           | Tidak                     |
| Claude      | `~/.claude.json` (+ `~/.claude/settings.json`) | `playwright`                                                                                               | Tidak           | Tidak (`.mcp.json` absen) |
| Codex       | `~/.codex/config.toml`                         | `playwright`, `stitch`, `GitKraken`, `node_repl`, `openaiDeveloperDocs`, `computer-use`, `exa`, `context7` | Tidak           | Tidak (`.codex/` absen)   |

- Hanya `playwright` yang seragam di ketiga agent.
- Root repo hanya memuat `AGENTS.md` (tanpa `CLAUDE.md`, `GEMINI.md`, `.agents/`, `.claude/`,
  `.codex/`, atau `.mcp.json`). Untuk Claude Code, bila aturan `AGENTS.md` ingin otomatis terbaca,
  pertimbangkan pointer tipis tanpa menyalin isi aturan.
- Worktree lama `.worktrees/wt-mcp-roles` dan `.worktrees/wt-mcp-spike` memiliki referensi `.git`
  rusak saat diperiksa dengan `git -C` (branch `spike/mcp-oauth` sendiri tetap utuh di repo utama).

## Changed files

- `docs/reports/QLICKHUB_MCP_AUDIT_2026-12-14.md` — laporan audit lengkap ini.
- `TODO.md` — memperbarui item existing `QLICKHUB-PRODUCT-MCP` (tanpa item duplikat).
- `docs/features/QLICKHUB-PRODUCT-MCP/README.md` — menambah tautan ke laporan audit.
- `docs/features/QLICKHUB-PRODUCT-MCP/breakdown.md` — menambah blocker P0–P2 dan window 2026-12-15.
- `docs/features/QLICKHUB-PRODUCT-MCP/testing.md` — menambah checklist uji keamanan & verifikasi
  tertunda.
- `docs/features/QLICKHUB-PRODUCT-MCP/setup.md` — mengganti `"serverUrl"` menjadi `"url"` dan
  menandai `.agents/mcp_config.json` perlu verifikasi.

## Validation

Environment: worktree `.worktrees/wt-mcp-audit` (branch `docs/mcp-audit-findings`, di-fast-forward
ke `origin/main` @ `796bfb1e`), database N/A.

- `node scripts/checkDocs.mjs` — exit 0; `Documentation governance passed.`
- `node tools/docsys/cli.mjs completeness` — exit 0;
  `docsys completeness: 75 gap (DS-R01=65, DS-R03=10); 75 sudah di baseline, 0 baru, 0 sudah beres.`
- `../../node_modules/.bin/prettier --check` pada 6 berkas yang diubah — percobaan pertama
  melaporkan style warning hanya pada `docs/reports/QLICKHUB_MCP_AUDIT_2026-12-14.md`; diperbaiki
  dengan `prettier --write` lalu diuji ulang hingga lulus.
- `git diff --name-only` di worktree dan repo utama — memastikan hanya 6 berkas yang disetujui
  berubah dan `TODO.md` lokal pada `codex/prd-mermaid-studio` tidak tersentuh.
- Tidak dijalankan (di luar scope dokumentasi): build, lint kode, unit/integration PostgreSQL,
  `npm audit`, atau UAT client.

## Risks or follow-up

- Temuan keamanan P0–P1 **belum diperbaiki dalam task ini** (hanya dicatat agar tidak terlewat).
- Branch `docs/mcp-audit-findings` diteruskan melalui PR **Tier 1** (`opsi 1`, 2026-12-15).
- `TODO.md` lokal pada branch `codex/prd-mermaid-studio` tidak disentuh.

## Human decision summary

Temuan audit telah didokumentasikan secara terpusat di branch `docs/mcp-audit-findings` dari
`origin/main` (`6ec2db01`). Keputusan Owner yang masih dibutuhkan berikutnya: (1) apakah perubahan
dokumen ini di-commit dan dibuka sebagai PR **Tier 1** (`docs/reports/**`, `docs/features/**`,
`TODO.md`), dan (2) prioritas tindak lanjut perbaikan P0 `spike/mcp-oauth`, pemindahan laporan S0 ke
`docs/reports/`, serta evaluasi `apps/api/src/modules/mcp/**` ke `quality/tier2-paths.txt`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → tetap `Todo` (ditambahkan catatan & tautan blocker audit 2026-12-14).
