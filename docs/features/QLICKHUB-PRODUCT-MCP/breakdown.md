# QLICKHUB-PRODUCT-MCP — Tahap 3: Breakdown

**Status:** Disetujui
**Gerbang:** G3 — disetujui Owner pada 2026-12-15 (`P1a`–`P6`)–2026-12-17 (`P7`–`P9`), dan diperluas untuk **Wave 2 (`P10`–`P16` / `S1`–`S7`)** lewat pilihan `pilih b` (2026-12-17) beserta Approval Window slice **`P10`** (`S1`) & **`P11`** (`S2`)
**Applicable Policy IDs:** AI-002, AI-005, AI-009, AI-013, AI-014, AI-021, SDLC-001, SDLC-002, DATA-007

## WRA dan capability

Estimasi keseluruhan Feature v1–v3: **13/16 (`Ready after split`)**. Setelah **G0–G2 disetujui
Owner pada 2026-12-15** ([ADR-051](../../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md) dan
[ADR-052](../../adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md) `Accepted`), rilis **v1** dipecah
menjadi vertical slice berikut agar setiap phase memiliki **WRA ≤ 8/16**:

| Slice     | Lingkup v1                                                                                                                                                                  | Estimasi WRA (8 dimensi)                                                             | Prasyarat / bukti minimum                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| **P1a**   | Migrasi OAuth store resmi (`ENABLE ROW LEVEL SECURITY`, cleanup `expires_at`), distributed PostgreSQL rate limiter `/oauth` & `/mcp`, server OAuth `/oauth` + `vercel.json` | `7/16` (`req 0, lap 1, data 1, auth 2, contract 0, ketersinggungan 1, val 1, ext 1`) | E3 clean migration (`DATA-007`), PKCE `S256`, CSRF, `429` PG store, fail-closed secrets |
| **P1b**   | Resource server `/mcp` + RFC 9728 + tool read `get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, `list_my_planner_workspaces` (`AC-1.1`, `AC-1.2`)                | `6/16` (`req 0, lap 1, data 0, auth 1, contract 0, ketersinggungan 1, val 2, ext 1`) | Setelah P1a; E3 akses nonmember/downgrade/revokasi + `SP-4` no session leak             |
| **P2**    | Preview payload grooming & bounded read konteks Folder/Spec (`AC-2.1`, read-only)                                                                                           | `6/16` (`req 0, lap 1, data 0, auth 1, contract 0, ketersinggungan 1, val 2, ext 1`) | Setelah P1b; E2 validation errors + E3 no-write & nonmember denial                      |
| **P3**    | Publish atomik Feature Spec (`ADR-036`) + idempotency receipt + audit `actor=agent, via=mcp` (`AC-3.1`–`AC-3.4`)                                                            | `7/16` (`req 0, lap 1, data 1, auth 1, contract 1, ketersinggungan 1, val 2, ext 0`) | Setelah P2; E3 transaksi atomik, retry/konflik idempotency, rollback, UI read-back      |
| **P6**    | Bantuan assign PO (`assignment-preview` + timeline + `K9 = a` + redaksi `AUTH-011`; `AC-5.1`, `AC-5.2`)                                                                     | `6/16` (`req 0, lap 1, data 0, auth 1, contract 0, ketersinggungan 1, val 2, ext 1`) | Dapat paralel/setelah P2; E3 spesialisasi, bentrok, redaksi lintas Workspace            |
| **P4/P5** | Finalisasi `setup.md`, UAT Staging & client Tier A (`Antigravity`, `Claude Code/Web`, `Codex`) + Tier B dicatat, observability & gate Production (`AC-4.1`)                 | `6/16` (`req 0, lap 1, data 0, auth 0, contract 0, ketersinggungan 1, val 2, ext 2`) | Setelah P3 & P6; E4 client UAT + G5 verifier + `db:migrate:prod` (`ADR-039`)            |

> [!IMPORTANT]
> Persetujuan **G3** mengotorisasi Approval Window per slice (`P1a`, lalu `P1b`, dst.) — **tidak
> langsung mengotorisasi seluruh v1–v3 sekaligus**. PR implementasi runtime pada `apps/api/src/modules/mcp/**`
> wajib melalui jalur **Tier 2** (`quality/tier2-paths.txt`).

## Peta phase usulan

| Phase | Hasil dan AC utama                                | BE                                                                                                 | FE                                     | QA                                                                          | Dependensi / readiness                                      |
| ----- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| P0    | Problem, ADR keputusan, kontrak, breakdown        | Analisis service/auth                                                                              | Review OAuth UI jika diperlukan        | Review test plan                                                            | Draft docs; belum approve                                   |
| P1    | OAuth + profil + Workspace read; AC-1.1/1.2       | Grant, discovery, revocation, policy read                                                          | Login/consent bila perlu               | E3 akses dan token + staging login                                          | WRA belum final sampai provider dipilih; pecah lagi bila >8 |
| P2    | Preview dan konteks Folder/Spec; AC-2.1           | Tool/schema, bounded read, no-write                                                                | N/A: agent UI                          | E2/E3 no-write, denial                                                      | Setelah P1 Accepted; estimasi WRA 8                         |
| P3    | Publish atomik + retry + audit; AC-3.1–3.4        | Orchestration bersama primitive transaction-aware, dedup                                           | N/A: hasil di halaman Feature existing | E3 atomicity, concurrency, audit, regression UI                             | WRA perlu dihitung ulang; pecah bila >8 sebelum G3          |
| P4    | Onboarding tiga client; AC-4.1                    | Transport/observability staging                                                                    | Panduan koneksi                        | E4 Codex/Claude/Antigravity + source read-back                              | Setelah publish Accepted, akun client tersedia              |
| P5    | Release terukur                                   | Rate limit, metrics, rollback                                                                      | N/A bila UI tidak berubah              | Verifier dan target smoke                                                   | ADR/SSoT, QA, PO dan izin deployment                        |
| P6    | v1 bantuan assign; AC-5.1/5.2                     | Tool kandidat + cek bentrok di atas assignment-preview/timeline                                    | N/A: agent UI                          | E3 kecocokan spesialisasi, bentrok, redaksi lintas Workspace                | Bersama P2; estimasi WRA 6                                  |
| P7    | v2 baca semua role + Leader; AC-6.x, 7.1, 9.x     | Kontrak `mcpRead.ts` + 18 tool read di `mcpReadService.ts` + filter `K4` `tools/list` (`PHASE-07`) | N/A                                    | E2 + E3 akses ADR-043, Leader Owner/Admin, `tools/list` per role            | Disetujui `ok jalankan` (Opsi 1, WRA 6/16)                  |
| P8a   | v3 write Shared, Planner assign & Dev; AC-8.1/8.3 | Kontrak `mcpWrite.ts` + `11` tool write di `mcpWriteService.ts` + guard `archivedAt` (`PHASE-08A`) | N/A                                    | E2 + E3 transisi, race claim `409`, `ADR-043`/`ADR-052`, audit `via: 'mcp'` | Merged `PR #203` (`600809f6`, WRA 7/16)                     |
| P8b   | v3 write QA & Bug + 2 read prasyarat; AC-8.2/8.3  | `get_task_test_executions`, `list_test_case_versions`, & 10 tool write QA/Bug (`PHASE-08B`)        | N/A                                    | E2 + E3 siklus QA/Evidence/`ADR-041`/Bug/`ADR-048`/audit `via: 'mcp'`       | Merged `PR #206` (`a8449844`, WRA 6/16)                     |
| P9    | Prompts per role (K8) + setup v1–v3 + ceklist E4  | Kontrak `mcpPrompts.ts` + 4 prompts `K8` (`mcpPromptRegistrations.ts`) + `listChanged: false`      | Panduan `setup.md` `v1`–`v3`           | E2 + E3 `listPrompts`/`getPrompt` `K4`; persiapan E4 Claude/Codex/AGY       | Merged (`AC-8`/`P9`, WRA 4/16)                              |

### Roadmap Wave 2 (`P10`–`P16`, G3 disetujui Owner 2026-12-17 via `pilih b`, tiap slice `WRA ≤ 8/16`)

Tool di [QA-KPI-DATA](../QA-KPI-DATA/breakdown.md) (`KD-P2`: `update_bug_kpi_fields`, `mark_prd_received`, `mark_prd_reviewed`; `KD-P3`: `list_releases`, `get_release`) tidak diulang di sini agar bebas konflik. Larangan `K6` / `AI-013` / `AI-021`, `K9 = a`, dan Dev `K10 = a` tetap berlaku.

| Phase / Slice | Scope | Area BE / Kontrak / UI | Est. WRA | Bukti minimum | Status |
| --- | --- | --- | --- | --- | --- |
| **P10 (`S1`)** | OAuth multi-akun (`Masuk dengan akun lain` di `/oauth/interaction/:uid` + kelola/cabut grant OAuth user) (`REQ-10`) | `mcpOAuthRoutes.ts`, `mcpInteractionViews.ts`, `mcpAuthServer.ts`, `mcpOidcPostgresAdapter.ts` (`0` migrasi) | `5/16` | E2 CSRF + CSP + E3 switch akun A→B tanpa mutus token A/sesi web + cabut grant `401` | Selesai — E2 + E3 lulus & merged (`PR #233`, [PHASE-10](phases/PHASE-10.md)) |
| **P11 (`S2`)** | Bug Read & Edit Pack: `list_my_bugs`, `list_bugs`, `get_bug`, `get_bug_triage_options`, `get_bug_retest_history`, `list_bug_activity`, `update_bug` (`REQ-11`) | `mcpRead.ts`, `mcpWrite.ts`, `mcpReadService.ts`, `mcpWriteService.ts`, `bugService.updateBug` audit `via: 'mcp'` (`0` migrasi) | `6/16` | E2 schema + pagar `AI-021` + E3 `AUTH-013`, `triage-options`, `USER-TICKETS` PII, arsip `CONFLICT`, & parity REST | Selesai — E2 + E3 lulus & merged (`PR #235`, [PHASE-11](phases/PHASE-11.md)) |
| **P12 (`S3`)** | Task/Subtask CRUD langsung, edit komentar sendiri, Task links PO (`K10 = a` Dev tetap), relasi, & Readiness findings/handoffs/`remind_po` (`REQ-12`) | `mcpRead*`, `mcpWrite*`, `taskService`, `taskDiscussionService`, `taskRelations`, `taskLinkService`, `requirementFindingService`, `testManagementService`, `featureReadinessService`, `featureHandoffService` (`0` migrasi) | `7/16` | E2 + E3 `ADR-043`, `K10 = a` Dev ditolak link, audit `via: 'mcp'` | Selesai — E2 + E3 lulus & merged (`PR #244`, [PHASE-12](phases/PHASE-12.md)) |
| **P13a (`S4a`)** | Folders CRUD/move/archive, Feature Spec non-Gemini (`create`, `saveSection`, `answerQuestion`, `apply`, read specs/questions), & Requirements/AC/bulk-correction tanpa `delete` (`REQ-13`, `K6`, `K11 = Opsi 1`) | `mcpRead*`, `mcpWrite*`, `folderService`, `featureSpecService`, `featureSpecAiService`, `requirementService` (`0` migrasi) | `7/16` | E2 + E3 `K4` Planner-only writes, `apply` idempoten, `K6` tanpa delete, & audit `via: 'mcp'` | Selesai — E2 + E3 lulus & merged (`PR #256`, [PHASE-13A](phases/PHASE-13A.md)) |
| **P13b (`S4b`)** | Product Brief (`get`, `update`), QA Docs & versi (`list`, `get`, `create`, `addVersion`), Workspace Traceability / Delivery Trace, & Requirement↔Test Case (`REQ-13`, `AUTH-013`, `K11 = Opsi 1`) | `mcpRead*`, `mcpWrite*`, `qaDocumentService`, `traceabilityService` (`0` migrasi) | `6/16` | E2 + E3 `AUTH-013` brief/delivery-trace, `owner/admin/qa` QA Doc, `planner/qa` Test Case, audit `via: 'mcp'`, & parity REST | Selesai — E2 + E3 lulus & merged (`PR #258`, [PHASE-13B](phases/PHASE-13B.md)) |
| **P14 (`S5`)** | QA Test Management lanjutan (`list_qa_test_cycles`, AC versi Test Case, `get_test_case_activity`, `validate_test_scope`) (`REQ-14`) | `mcpRead*`, `mcpWrite*`, `testManagementService` (`0` migrasi) | `5/16` | E2 + E3 `qa`-only, draft-only `CONFLICT`, audit `via: 'mcp'`, & `AI-021` | Selesai — E2 + E3 lulus & merged (`PR #259`, [PHASE-14](phases/PHASE-14.md)) |
| **P15 (`S6`)** | Leader Hub lengkap (`flow`, `quality-board`, `workload`, `blockers`, `feature`, `team-report`), `effort-baseline`, detail Workspace/activities/rollout, Work Calendar, `/me/capacity`, notifikasi, & metadata attachment (`REQ-15`) | `mcpRead*`, `mcpWrite*`, `mcpGuards`, `leader`, `workspaces`, `personalCapacity`, `notifications`, `attachments` (`0` migrasi, `0` upload binary) | `6/16` | E2 + E3 fail-closed Leader, `AUTH-011`, `ADR-043`, `K9 = a`, & milik sendiri (`/me/*`) | Selesai — E2 + E3 lulus & merged (`PR #269`, [PHASE-15](phases/PHASE-15.md)) |
| **P16 (`S7`)** | Tiket User / Support (`USER-TICKETS` sudah `Active` `#170`): `list_tickets`, `create_ticket`, `get_ticket`, `update_ticket_status`, `convert_ticket_to_bug`, `link_ticket_bug`, `add_ticket_note` (`REQ-16`, **Opsi 1** `reportedAt`) | `mcpRead*`, `mcpWrite*`, `mcpGuards`, `ticketService` (`0` migrasi), pelonggaran `K4` terkontrol khusus tool tiket untuk role `support` | `6/16` | E2 + E3 role `support`/QA/Owner, tanpa PII ke Dev/PO, audit `via: 'mcp'`, & pagar `AI-021` | E2 + E3 lulus ([PHASE-16](phases/PHASE-16.md); menunggu PR Tier 2) |

Tiket Support (`S7`) kini memakai `USER-TICKETS` yang telah `Active` (`PR #170`); `TICKET-SLA` & integrasi tetap di `BUG-INTAKE-SLA`. `K9 = a` dan `K10 = a` Developer tetap tidak berubah. Target PR per phase adalah PR terpisah dari worktree `origin/main` agar tetap Tier 2 reviewable.

## Change Impact Map dan berkas calon

Cross-boundary change untuk implementasi. MCP → auth principal → Workspace/Feature Spec policy →
persistence + audit + receipt → UI/REST pembaca yang sudah ada.
Calon area: apps/api/src/modules/mcp, modules/auth, modules/featureSpecs, policies,
packages/contracts/src, migrations Sequelize, app wiring, integration tests, dokumen deployment.
Provider/SDK dependency, OAuth UI, migrations, dan host belum dipilih.
Dampak data: additive grants/dedup mungkin diperlukan. Authorization: principal baru, tanpa role
baru. Migration risk: additive, perlu clean migration dan recovery; tidak ada backfill/destructive
migration yang diotorisasi. UI baru perlu Atomic/touch/keyboard serta tiga breakpoint jika ada.

## Blocker keamanan & audit pra-S3/Build (2026-12-14)

Ringkasan temuan dari
[laporan audit keamanan & multi-agent 2026-12-14](../../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md)
yang wajib masuk daftar pengerjaan sebelum Preview publik (`spike/mcp-oauth`) atau fase Build
(`origin/main`):

- **P0 — Keamanan & keandalan `spike/mcp-oauth` sebelum S3 Preview:**
  - Terapkan `options.signingJwk` di `createMcpAuthServer` dan wajibkan _fail-closed_ untuk
    `signingJwk` serta `cookieSecret` saat `store === 'postgres'`.
  - Tambah rate limiter khusus OAuth/MCP (jangan bergantung pada `loginRateLimiter` yang di-skip saat
    `NODE_ENV !== 'production'`, dan lindungi `/mcp`, `/oauth/reg`, `/oauth/token`, `/oauth/auth`,
    serta interaksi OAuth).
  - Tambah proteksi CSRF eksplisit pada `POST /oauth/interaction/:uid/{login,continue,confirm,abort}`
    (karena dilepas dari `enforceTrustedOrigin`).
  - Rancang mitigasi prompt injection / _confused deputy_ untuk tool write (`K3 = a`).
- **P1 — Hardening, governance, & tata kelola sebelum G1/G3:**
  - Tampilkan `client_id`/domain, `redirect_uri`, dan scope pada `consentPage` (cegah spoofing nama
    client DCR).
  - Verifikasi proteksi SSRF/timeout CIMD (`draft-03`), isolasi monkey-patch `redirectUriAllowed`,
    sweeper baris kedaluwarsa, validasi defensif `aud`, `scopes_supported` RFC 9728, rewrite root
    `.well-known`, dan path issuer dinamis.
  - Kunci akses tabel `mcp_spike_oidc_store` (dan tabel OAuth final nanti) dengan `ENABLE ROW LEVEL
SECURITY` sesuai [ADR-050](../../adr/ADR-050-SUPABASE-DATA-API-LOCKDOWN.md) / `DATA-007` (dijaga
    test `dataApiLockdownMigration`).
  - Pastikan tool write v3 menegakkan aturan Workspace archived di service/policy (karena `/mcp`
    di-mount sebelum middleware `rejectArchivedWorkspaceMutation`).
  - Pindahkan laporan spike S0 dari folder lokal `Claude outputs/` ke `docs/reports/` agar terlacak
    di repo; selesaikan ADR `AI-001`/`K3 = a` dan uji `K4` terhadap MCP 2026-07-28.
  - Evaluasi penambahan `apps/api/src/modules/mcp/**` ke `quality/tier2-paths.txt` (usulan; butuh
    persetujuan Owner karena menyentuh Tier 2) saat implementasi Build dimulai.
- **P2 — Hygiene dev multi-agent (opsional, di luar jalur rilis produk):**
  - Selaraskan baseline server MCP lokal (Claude/Codex/Antigravity — saat ini hanya `playwright` yang
    sama), rapikan worktree `.worktrees/wt-mcp-*` lama yang referensi `.git`-nya rusak, dan
    pertimbangkan pointer tipis ke `AGENTS.md` bila Claude Code dipakai rutin di repo ini.

## Window pembaruan dokumentasi

2026-11-03: instruksi user "update docnya" untuk draft v1, baseline 058d6d1.

2026-11-18: Owner menyetujui rencana perluasan semua role beserta rekomendasi K1–K8, dengan PR
ditahan sampai Owner menyetujui. Worktree terpisah `.worktrees/wt-mcp-roles`, branch
`claude/mcp-all-roles-docs`, baseline `origin/main` @ `e710d525`, dibuat oleh Owner. Path:
folder Feature ini, `docs/plans/README.md`, rencana perluasan, laporan, item MCP di `TODO.md`, dan
baris katalog Feature. Tidak mencakup kode, migration, ADR Accepted, SSoT/policy, credential,
commit/push/PR, atau deploy. Pemulihan: buang branch/worktree tersebut.

2026-12-15: Owner menyetujui `opsi a` untuk mencatat temuan audit keamanan & multi-agent 2026-12-14.
Worktree terpisah `.worktrees/wt-mcp-audit`, branch `docs/mcp-audit-findings`, diperbarui ke
`origin/main` @ `796bfb1e` (termasuk referensi ADR-050 / `DATA-007`). Path: laporan audit baru, item
MCP di `TODO.md`, serta `README.md`, `breakdown.md`, `testing.md`, dan `setup.md` di folder Feature
ini. Tidak mencakup kode, migration, SSoT/policy, `quality/tier2-paths.txt`, atau deploy. Pemulihan:
buang branch/worktree tersebut atau tutup/revert PR Tier 1.

2026-12-15: Owner menyetujui G0–G2, penerimaan `ADR-051` & `ADR-052`, sinkronisasi `AI-001` (`docs/1_ARCHITECTURE.md` §6D), penambahan `apps/api/src/modules/mcp/**` ke `quality/tier2-paths.txt`, serta pencatatan laporan UAT Vercel Preview HTTPS S3 (`docs/reports/QLICKHUB_MCP_PREVIEW_UAT_2026-12-15.md`). Window ini **belum** mengizinkan perubahan kode runtime di `apps/` atau migrasi Production (menunggu persetujuan G3 Breakdown terlebih dahulu).

2026-12-15: Owner menyetujui **G3 Breakdown** (`P1a`–`P6`) dan **Approval Window slice `P1a`** (`setuju G3 P1a` + **Opsi 1**: buat tabel resmi `mcp_oauth_store` secara additive dengan RLS aktif tanpa `DROP TABLE mcp_spike_oidc_store`), termasuk penambahan dependensi `oidc-provider`, rate limiter PostgreSQL terdistribusi, server OAuth `/oauth` + discovery `.well-known`, dan pembersihan worktree merged `.worktrees/wt-mcp-g2-docs`. Lihat [phases/PHASE-01.md](phases/PHASE-01.md).

2026-12-16: Owner menyetujui **Approval Window slice `P1b`** (`setuju`): penambahan `@modelcontextprotocol/server`, `@modelcontextprotocol/node`, dan `@modelcontextprotocol/client` (dev), router `/mcp` stateless + `/.well-known/oauth-protected-resource{/mcp}`, `vercel.json`/`vercelHandler.ts`, dan 4 tool read-only (`get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, `list_my_planner_workspaces` terfilter `K4`) tetap di balik flag default `MCP_OAUTH_ENABLED=false` tanpa migrasi DB baru. Lihat [phases/PHASE-01B.md](phases/PHASE-01B.md).

2026-12-16: Owner menyetujui **Approval Window slice `P2`** (`setuju`): kontrak kanonis [mcpGrooming.ts](../../../packages/contracts/src/mcpGrooming.ts) dan 3 tool read-only Planner terfilter `K4` (`list_feature_folders`, `get_feature_spec`, `preview_groomed_feature` dengan redaksi bentrok lintas-Workspace `AUTH-011` dan 0 mutasi domain) tetap di balik `MCP_OAUTH_ENABLED=false` tanpa migrasi DB baru, plus pembersihan worktree merged `.worktrees/wt-mcp-p1b-read`. Merged lewat `PR #194` (`9e52b219`). Lihat [phases/PHASE-02.md](phases/PHASE-02.md).

2026-12-16: Owner menyetujui **Approval Window slice `P3`** (`ok jalankan`, Opsi A `0` migrasi): `publish_feature` atomik (`McpPublishFeatureInputSchema`/`ResultSchema`, `featureSpecService.publishFromGroomed` memakai ulang `apply_fingerprint` + `snapshot.publishPayloadDigest` untuk idempotensi/konflik serta `actorType: 'agent', via: 'mcp'`) di bawah guard `K4`, tanpa migrasi DB baru dan tetap di balik `MCP_OAUTH_ENABLED=false`, plus pembersihan worktree merged `.worktrees/wt-mcp-p2-preview`. Merged lewat `PR #196` (`b75bd424`). Lihat [phases/PHASE-03.md](phases/PHASE-03.md).

2026-12-16: Owner menyetujui **Approval Window slice `P6`** (`ok jalankan`, Opsi A `0` migrasi): `find_available_assignees` (`memberSupportsDeliveryArea`, termasuk legacy `dev` tanpa spesialisasi dengan flag eksplisit `hasUnclassifiedSpecialty`, tanpa poin/cuti `K9 = a`, redaksi `AUTH-011` tanpa ID/Workspace lintas-Workspace) dan `check_assignment_conflict` (validasi active member non-`support` sebelum memanggil `capacityService.previewAssignmentConflict`, `FLOW-007`), tetap di balik `MCP_OAUTH_ENABLED=false`, plus pembersihan worktree merged `.worktrees/wt-mcp-p3-publish`. Merged lewat `PR #197` (`14d90b20`). Lihat [phases/PHASE-06.md](phases/PHASE-06.md).

2026-12-16: Owner menyetujui **Approval Window slice `P4/P5`** (`ok jalankan opsi a` — Opsi A aktivasi langsung di Vercel Production `https://qlickhub.vercel.app` sesuai `AI-013`): finalisasi [setup.md](setup.md), pembersihan worktree merged `.worktrees/wt-mcp-p6-assign`, konfigurasi 6 variabel `MCP_OAUTH_*` di Vercel Production + redeploy `14d90b20`, verifikasi endpoint OAuth/MCP HTTPS Production, dan penyiapan UAT client Tier A (`Antigravity`, `Claude`, `Codex`) menuju G5/G6. Lihat [phases/PHASE-04-05.md](phases/PHASE-04-05.md).

2026-12-16: Owner menyetujui **Approval Window slice `P7`** (`ok jalankan`, Opsi 1 seluruh 18 tool read-only `v2` dalam 1 slice, WRA 6/16 `Ready`, `0` migrasi database, `0` perubahan UI): kontrak kanonis [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), loader `listTaskRequirementsWithCriteria` di [requirementService.ts](../../../apps/api/src/modules/requirements/requirementService.ts), helper [mcpValidation.ts](../../../apps/api/src/modules/mcp/mcpValidation.ts), [mcpReadService.ts](../../../apps/api/src/modules/mcp/mcpReadService.ts) (guard `assertTaskReadable` `ADR-043`, `requireLeaderScope` fail-closed, redaksi `AUTH-011`), registrasi `K4` di [mcpReadToolRegistrations.ts](../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts), dan unit/integration test PostgreSQL `P7`. Lihat [phases/PHASE-07.md](phases/PHASE-07.md).

2026-12-16: Owner menyetujui **Approval Window slice `P8a`** (`ok jalankan`, Opsi 1 `11` tool write `v3` + hardening `get_my_work_queue` Workspace arsip, WRA `7/16` `Ready`, `0` migrasi database, `0` perubahan UI): kontrak [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), guard bersama [mcpGuards.ts](../../../apps/api/src/modules/mcp/mcpGuards.ts), [mcpWriteService.ts](../../../apps/api/src/modules/mcp/mcpWriteService.ts), registrasi `K4` [mcpWriteToolRegistrations.ts](../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts), propagasi audit atomik `{ actorType: 'agent', via: 'mcp', clientId }` pada modul `tasks`/`featureReadiness`/`bugs`, dan unit/integration test PostgreSQL `P8a`. Merged lewat `PR #203` (`600809f6`). Lihat [phases/PHASE-08A.md](phases/PHASE-08A.md).

2026-12-16: Owner menyetujui **Approval Window slice `P8b`** (`jalankan`, Opsi 1 `10` tool write QA/Bug `v3` + `2` tool read prasyarat `get_task_test_executions` & `list_test_case_versions`, WRA `6/16` `Ready` untuk E2 + E3, `0` migrasi database, `0` perubahan UI, pembersihan worktree merged `.worktrees/wt-mcp-p8a-write`): kontrak [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts) & [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), propagasi audit atomik `{ actorType: 'agent', via: 'mcp', clientId }` pada [testManagementService.ts](../../../apps/api/src/modules/testManagement/testManagementService.ts) & [bugService.ts](../../../apps/api/src/modules/bugs/bugService.ts), registrasi `K4`, serta unit/PostgreSQL integration test `P8b`. Merged lewat `PR #206` (`a8449844`). Lihat [phases/PHASE-08B.md](phases/PHASE-08B.md).

2026-12-17: Owner menyetujui **Approval Window slice `P9`** (`ok jalankan`, Opsi 1, WRA `4/16` `Ready` untuk E2 + E3, `0` migrasi database, `0` perubahan UI, pembersihan worktree merged `.worktrees/wt-mcp-p8b-qa-write`): kontrak [mcpPrompts.ts](../../../packages/contracts/src/mcpPrompts.ts), registrasi `4` MCP Prompts `K8 = A` terfilter `K4` (`planner_grooming`, `developer_subtask`, `qa_verification`, `leader_overview`) di [mcpPromptRegistrations.ts](../../../apps/api/src/modules/mcp/mcpPromptRegistrations.ts) & [mcpServerFactory.ts](../../../apps/api/src/modules/mcp/mcpServerFactory.ts) (`capabilities.tools.listChanged = false`, `capabilities.prompts.listChanged = false`), pembaruan panduan [setup.md](setup.md) (`v1`–`v3` + reconnect), unit/PostgreSQL integration test `P9`, dan ceklis E4 UAT nyata client Tier A/B. Lihat [phases/PHASE-09.md](phases/PHASE-09.md).

2026-12-17: Owner menyetujui **Perluasan Wave 2 G0–G3 (`P10`–`P16` / `S1`–`S7`)** serta **Approval Window slice `P10` (`S1`)** dan **`P11` (`S2`)** (`pilih b`, masing-masing sebagai PR Tier 2 terpisah dengan `0` migrasi database dan tanpa tumpang tindih 5 tool `QA-KPI-DATA` `KD-P2`/`KD-P3`): (a) pembaruan dokumen G0–G3 Wave 2 (`problem.md`, `solution.md`, `product.md`, `breakdown.md`, `contracts.md`, `authorization.md`, `README.md`, `FEATURE_CATALOG.md`, `TODO.md`), (b) `P10` (`S1`, WRA `5/16` `Ready`, merged `PR #233`) untuk tombol *"Masuk dengan akun lain"* + `GET /oauth/grants` + `POST /oauth/grants/revoke` ([phases/PHASE-10.md](phases/PHASE-10.md)), dan (c) `P11` (`S2`, WRA `6/16` `Ready`, merged `PR #235`) untuk `6` tool read Bug + `update_bug` dengan audit `{ actorType: 'agent', via: 'mcp', clientId }` dan pagar `AI-021`/`AUTH-013` ([phases/PHASE-11.md](phases/PHASE-11.md)).

2026-12-18: Owner menyetujui **Approval Window slice `P12` (`S3`)** (`ok jalankan`, **Opsi A + Opsi 1**, WRA `7/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `6` tool read-only (`list_tasks`, `get_acceptance_checks`, `list_task_links`, `get_feature_readiness`, `list_readiness_findings`, `get_feature_handoffs`) + `15` tool write (`create_task`, `create_subtask`, `update_task`, `move_task`, `complete_task`, `complete_qa_review`, `update_comment`, `create_task_relation`, `add_task_link`, `update_task_link`, `create_readiness_finding`, `clarify_readiness_finding`, `triage_readiness_finding`, `resolve_readiness_finding`, `remind_po`) dengan tetap menegakkan `K10 = a`, `K6`, `AUTH-013`, `AUTH-016`, `AI-021`, cooldown 24 jam `remind_po`, dan audit `{ actorType: 'agent', via: 'mcp', clientId }` (`PR #244` merged `56e436c5`, [phases/PHASE-12.md](phases/PHASE-12.md)).

2026-12-18: Owner menyetujui **Approval Window slice `P13a` (`S4a`)** (`ok jalankan`, **Opsi A + Opsi 1**: pecah `P13` menjadi `P13a`/`P13b`, kecualikan 4 generator Gemini `generate_spec_*` (`K11 = Opsi 1`), WRA `7/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `5` tool read-only Shared non-`support` (`list_feature_specs`, `list_spec_questions`, `list_requirements`, `get_requirement`, `list_acceptance_criteria`) + `13` tool write Planner-only (`create_folder`, `update_folder`, `move_folder`, `archive_folder`, `create_feature_spec`, `update_feature_spec_section`, `answer_spec_question`, `apply_feature_spec`, `create_requirement`, `update_requirement`, `create_acceptance_criterion`, `update_acceptance_criterion`, `bulk_correct_task_requirements` terbatas `'unlink' | 'deprecate'` per `K6`) dengan audit `{ actorType: 'agent', via: 'mcp', clientId }` (`PR #256` merged `5f859012`, [phases/PHASE-13A.md](phases/PHASE-13A.md)).

2026-12-19: Owner menyetujui **Approval Window slice `P13b` (`S4b`)** (`ok jalankan`, **Opsi 1**: tetap kecualikan 4 generator Gemini `generate_spec_*` `K11 = Opsi 1`, WRA `6/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `6` tool read-only Shared non-`support` (`get_product_brief`, `list_qa_documents`, `get_qa_document`, `get_workspace_traceability`, `get_delivery_trace`, `list_requirement_test_cases` dengan `assertTaskReadable` `ADR-043` / `assertNonSupportWorkspaceMember`) + `5` tool write (`update_product_brief` Planner + audit `TaskActivityModel`, `create_qa_document` & `add_qa_document_version` `Owner`/`Admin`/`QA`, `create_requirement_test_case` & `update_requirement_test_case` `Planner` + `QA`). Merged lewat `PR #258` (`287f803c`, [phases/PHASE-13B.md](phases/PHASE-13B.md)).

2026-12-19: Owner menyetujui **Approval Window slice `P14` (`S5`)** (`ok jalankan`, WRA `5/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `4` tool read-only `qa`-only dalam `QA_READ_TOOLS` (`list_qa_test_cycles`, `get_test_case_version_ac`, `get_test_case_activity`, `validate_test_scope`) + `1` tool write `qa`-only (`update_test_case_version_ac` draft-only `409 CONFLICT:` dengan audit `TestCaseActivityModel.metadata` `{ actorType: 'agent', via: 'mcp', clientId }`, tanpa `deleteTestCase` `K6`, import Sheet/CSV, atau `qrisSandbox`). Merged lewat `PR #259` (`ba5a39c2`, [phases/PHASE-14.md](phases/PHASE-14.md)).

2026-12-21: Owner menyetujui **Approval Window slice `P15` (`S6`)** (`ok jalankan`, **Opsi 1**: `hasNonSupportActiveMembership` untuk `/me/*` & `/notifications`, WRA `6/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `6` tool read Leader (`get_leader_flow`, `get_leader_quality_board`, `get_leader_workload`, `get_leader_blockers`, `get_leader_feature`, `get_leader_team_report`) + `8` tool read Shared non-`support` (`get_effort_baseline`, `get_workspace`, `list_workspace_activities`, `get_qa_assurance_rollout`, `get_work_calendar`, `list_task_attachments`, `get_my_capacity`, `list_notifications`) + `4` tool write pribadi (`update_my_capacity`, `add_my_time_off`, `mark_notification_read`, `mark_all_notifications_read`, menjaga `K9 = a` & nol upload binary). Merged lewat `PR #269` (`2a1effa2`, [phases/PHASE-15.md](phases/PHASE-15.md)).

2026-12-21: Owner menyetujui **Approval Window slice `P16` (`S7`)** (`ok setuju`, **Opsi 1**: `reportedAt` opsional dipetakan ke `receivedAt` agar `MCP_AGENT_FORBIDDEN_INPUT_FIELDS` `AI-021` tetap utuh, WRA `6/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`): `2` tool read (`list_tickets`, `get_ticket`) + `5` tool write (`create_ticket`, `update_ticket_status`, `add_ticket_note` untuk `owner`/`admin`/`qa`/`support`; `convert_ticket_to_bug`, `link_ticket_bug` untuk `owner`/`admin`/`qa` saja) dengan pelonggaran `K4` terkontrol khusus tiket (`canReadSupportTickets`, `canLinkTicketBugs`), isolasi PII Dev/PO `ADR-049`, arsip `CONFLICT:` pasca role check, dan audit `{ actorType: 'agent', via: 'mcp', clientId }` di `ticket_events` & `bug_activities` ([phases/PHASE-16.md](phases/PHASE-16.md)).

## Decision Snapshot dan stop conditions

Alternatif material di [solution.md](solution.md) dan ADR terkait telah diputuskan Owner (`G1`/`G2`
`Accepted` 2026-12-15, Wave 2 `pilih b` 2026-12-17, `P13a` Opsi A + Opsi 1 `2026-12-18`, `P13b` Opsi 1 `2026-12-19`, `P14` `2026-12-19`, `P15` Opsi 1 `2026-12-21`, dan `P16` Opsi 1 `2026-12-21`). Aktivasi `docs/5` tetap tidak masuk scope. Seluruh slice Wave 2 **`P10`–`P16`** (`S1`–`S7`) telah diimplementasikan (setiap PR Tier 2 menunggu label `owner-approved` sebelum auto-merge); sisa pekerjaan berada di `QA-KPI-DATA` (`KD-P2`, `KD-P3`) dan penutupan UAT E4 client nyata di Production.
