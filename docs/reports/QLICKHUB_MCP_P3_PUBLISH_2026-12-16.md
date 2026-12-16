# Laporan Implementasi QLICKHUB-PRODUCT-MCP Slice P3 (Publish Atomik `publish_feature`, Idempotency & Audit MCP)

## Task

QLICKHUB-PRODUCT-MCP Slice `P3` (`AC-3.1`–`AC-3.4`): mengimplementasikan tool write `publish_feature` untuk Planner pada server MCP `/mcp` (Opsi A `0` migrasi database baru), membungkus pembuatan Feature root, Feature Spec (`applied`), Product Brief, Requirement, Acceptance Criteria, Subtask, idempotency receipt (`replayed` & deteksi konflik payload), serta audit `actor=agent, via=mcp` dalam satu transaksi atomik PostgreSQL.

## Outcome

Planner (`Owner`, `Admin`, `PO`) kini memiliki tool write `publish_feature` di balik guard `K4` (tetap nonaktif di balik `MCP_OAUTH_ENABLED=false`):

- **Kontrak & canonical digest bersama (`packages/contracts/src/mcpGrooming.ts`):**
  - Menambahkan `McpPublishFeatureInputSchema` (mewajibkan `workspaceId`, `idempotencyKey` trim non-kosong maks 128 karakter, `folderId` opsional, `plan`, `prd`, `tasks`), `McpPublishFeatureResultSchema` (`idempotencyKey`, `featurePath`, `featureUrl`, plus seluruh receipt `ApplyFeatureSpecResponseSchema`), serta helper murni `canonicalPublishPayloadString` (`116/116` contract tests di `29 suites`, `mcpGrooming.test.ts` diperluas).
- **Publish atomik & receipt idempoten di `featureSpecService` (`apps/api/src/modules/featureSpecs/featureSpecService.ts`):**
  - Mengekstrak helper bersama `buildReviewedDraftContents` agar REST `apply()` dan MCP `publishFromGroomed()` berbagi validasi `plan`/`prd`/`tasks` (`evaluateFeatureSpecSection`) dan normalisasi `ReviewedDraftContents` tanpa duplikasi.
  - `featureSpecService.publishFromGroomed` menormalkan `idempotencyKey`, menghitung `keyFingerprint` (`sha256(['mcp_publish_v1', workspaceId, actorId, normalizedKey])`) serta `payloadDigest` (`sha256(canonicalPublishPayloadString)`), memvalidasi diagram Mermaid PRD (`inspectPrdDiagrams`), menolak Workspace/Folder arsip serta folder lintas Workspace sebelum menulis, dan mengeksekusi dalam satu transaksi PostgreSQL:
    - Bila `applyFingerprint` sudah ada di `feature_specs`, memanggil `resolveIdempotentPublish` untuk mengembalikan receipt tersimpan (`replayed: true`) bila `publishPayloadDigest` cocok atau menolak `CONFLICT:` bila payload berbeda.
    - Menciptakan root `TaskModel`, `FeatureSpecModel` (`status: 'applied'`, `applyFingerprint: keyFingerprint`), `persistReviewedDraftInTransaction` (Requirement, Acceptance Criteria, Subtask via `createTaskInTransaction`, dan Product Brief draft via `qaDocumentService.upsertProductBrief`), `FeatureSpecVersionModel` (`actorType: 'agent', via: 'mcp', snapshot.publishPayloadDigest`), serta `TaskActivityModel` `feature_spec.applied` (`actorType: 'agent'`, `via: 'mcp'`, `idempotencyKeyFingerprint`, dan `clientId` OAuth tanpa token).
    - Menangani race konkurensi melalui `SequelizeUniqueConstraintError` + lookup ulang `resolveIdempotentPublish` pasca rollback transaksi kedua.
- **Lapisan MCP & guard `K4` (`mcpTokenVerifier.ts`, `mcpGroomingService.ts`, `mcpServerFactory.ts`):**
  - Menambahkan `clientIdOf(authInfo)` di `mcpTokenVerifier.ts` tanpa mengubah struktur `principalOf`.
  - `publishGroomedFeature` di `mcpGroomingService.ts` memvalidasi input via `McpPublishFeatureInputSchema`, menegakkan `requirePlannerMember`, memanggil `featureSpecService.publishFromGroomed`, membentuk `featurePath` (`/work/features/${result.task.id}`) & `featureUrl`, dan memvalidasi keluaran via `McpPublishFeatureResultSchema`.
  - Tool `publish_feature` didaftarkan pada `buildMcpServer` di dalam guard `K4` (`plannerWorkspaces.length > 0`) dengan anotasi `PUBLISH_IDEMPOTENT` (`readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build (slice `P3`, G3 Breakdown disetujui Owner 2026-12-15), Feature Folder [`docs/features/QLICKHUB-PRODUCT-MCP/`](../features/QLICKHUB-PRODUCT-MCP/README.md) · [`PHASE-03.md`](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-03.md).
- **Work Readiness Assessment:** `7/16`, `Ready` (`<= 8/16` per G3 Breakdown; Opsi A `0` migrasi DB baru).
- **User plan approval:** Owner menyetujui rencana & Approval Window `P3` (`ok jalankan`, 2026-12-16) setelah PR `#194` (`P2`) ter-merge ke `main`.
- **Approval Window / high-risk decisions:** Baseline `origin/main` @ `9e52b219`; worktree bersih `.worktrees/wt-mcp-p3-publish` (`feat/mcp-p3-publish`) setelah membersihkan worktree & branch merged `P2`; dibatasi pada `packages/contracts/src/mcpGrooming*`, `apps/api/src/modules/featureSpecs/featureSpecService.ts`, `apps/api/src/modules/mcp/**`, docs/manifest/TODO/laporan; di luar cakupan: migrasi DB baru, helper assign `P6`, env Production, label `owner-approved`.
- **Agent capability and access:** Executor memverifikasi full build, `validate`, `contracts` (`116/116`), `web` (`1040/1040`), `quality:test` (`19/19`), full `apps/api test:integration` (`849/849` pada `177 suites`) pada DB PostgreSQL disposable bermigrasi kanonikal (dibersihkan via `dropdb` saat exit), dan `migrations:prod:check`. Executor tidak mengaktifkan Production flags maupun menambahkan `owner-approved`.
- **AC-to-evidence matrix:**

| Acceptance Criterion                                                 | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                                                                                                                                            | Verification status              |
| -------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| AC-3.1 Publish atomik full hirarki + link Feature + `readOnlyHint`   | E3 + E4 / E3                               | `mcpP3PublishPostgresIntegration.test.ts`: membuat root Feature, Spec `applied`, Product Brief draft (`QaDocument` + v1), Requirement, 2 AC, 2 Subtask, `featureUrl`, serta `readOnlyHint: false` (`sisa E4 UAT UI client`) | E3 Accepted (sisa E4 di `P4/P5`) |
| AC-3.2 Idempotency replay, concurrent race, & payload conflict       | E3 / E3                                    | `mcpP3PublishPostgresIntegration.test.ts`: replay sekuensial tanpa baris baru (`replayed: true`), balapan `Promise.all` 3-arah menjadi 1 Feature/Spec, serta reuse key beda payload -> `CONFLICT:`                          | Accepted                         |
| AC-3.3 Rollback atomik pada gagal tengah TX & injeksi pra-commit     | E3 / E3                                    | `mcpP3PublishPostgresIntegration.test.ts`: mismatch `deliveryArea` + injeksi `beforeCommit` error + Workspace/Folder arsip -> `0` baris tersisa lintas 10 tabel snapshot                                                    | Accepted                         |
| AC-3.4 Audit `actor=agent, via=mcp`, secret-free, & isolasi Dev/`K4` | E2 + E3 / E3                               | `mcpP3Unit.test.ts` (2/2), `mcpP3PublishPostgresIntegration` (`FeatureSpecVersion` `agent`/`mcp`, `TaskActivity` `feature_spec.applied` + `clientId` tanpa token, Dev murni `-32602`, hybrid PO/Dev `FORBIDDEN:`)           | Accepted                         |

- **Evidence outcomes:** Semua suite E2–E3 lulus penuh (`849/849` API PG disposable di `177` suite termasuk `35/35` test MCP `P1a`–`P3`, `116/116` contracts, `1040/1040` web di `180` file, `19/19` quality). Pada test awal `mcpP3PublishPostgresIntegration` sebelum perbaikan test setup, `devUser` sempat tercatat sebagai owner Workspace ketiga dan assertion awal mengharap `FeatureReadinessBaselineModel` langsung terbuat (padahal Brief draft baru memicu baseline setelah disetujui); setelah fixture `devWsOwnerUser` dipisah dan assertion Brief draft (`QaDocumentModel` + `QaDocumentVersionModel`) diterapkan, `124/124` focused suite dan `849/849` full suite lulus bersih.
- **Change Impact Map:** Module (`packages/contracts`, `apps/api/src/modules/featureSpecs/featureSpecService.ts`, `apps/api/src/modules/mcp/**`). Tidak ada perubahan route `/v1/*`, tidak ada perubahan UI, dan `0` migrasi DB.
- **Decision Snapshot:** Memilih Opsi A (`0` migrasi DB dengan `feature_specs.apply_fingerprint` terprefix `'mcp_publish_v1'` + `snapshot.publishPayloadDigest`) dibandingkan menambah tabel receipt baru; menghemat migrasi Production dan menjaga rollback PR semudah revert kode.
- **Agent handoff and independent verification:** Baseline `9e52b219` -> PR **Tier 2** menuju `origin/main` (`--auto --merge`, menunggu `CI/verify` + `owner-approved`).
- **Quality review (`§2A.H`):**
  - _Scope & method:_ Review skema kontrak, ekstraksi `buildReviewedDraftContents`, atomisitas `publishFromGroomed`, serta eksekusi unit & PostgreSQL integration.
  - _Reuse & DRY:_ Mengekstrak `buildReviewedDraftContents` agar `apply()` dan `publishFromGroomed()` berbagi validasi + normalisasi; memakai ulang `createTaskInTransaction`, `persistReviewedDraftInTransaction`, `writeVersion`, `logActivity`, `inspectPrdDiagrams`, dan `requirePlannerMember`; _resolved_.
  - _Duplicate / overlap:_ Tidak ada aturan validasi atau pembuatan task paralel; _none found_.
  - _Obsolete / unused code:_ Worktree merged `.worktrees/wt-mcp-p2-preview` dan branch `feat/mcp-p2-preview` dibersihkan sebelum build `P3`; _resolved_.
  - _Boundary & best-practice:_ Key idempotensi dinormalisasi (`trim`) dan diprefix per operasi/aktor/workspace; konflik payload maupun arsip mengembalikan error terstruktur tanpa mutasi; secret/token tidak ditulis ke DB maupun audit metadata; _resolved_.
  - _Regression evidence:_ Full `test:integration` (`849/849`), `contracts` (`116/116`), `web` (`1040/1040`), `quality:test` (`19/19`), dan `validate` seluruhnya lulus pasca perubahan kode; _resolved_.
- **Cross-layer quality gates:** Satu transaksi PostgreSQL penuh memanfaatkan unique index `feature_specs.apply_fingerprint` (tanpa tabel atau migration baru), tanpa perubahan UI, dan tanpa perubahan modul AI (`AI-001` terjaga karena write hanya dipicu tool call eksplisit dari agent terautentikasi `K3 = a`).

## Source of truth and impact

- **Applicable SSoT:** [`docs/1_ARCHITECTURE.md`](../1_ARCHITECTURE.md), [`docs/2_WORKFLOW_AND_ROLES.md`](../2_WORKFLOW_AND_ROLES.md), [`docs/4_AGENT_DEV_GUIDELINES.md`](../4_AGENT_DEV_GUIDELINES.md), [`docs/adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md`](../adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md), [`docs/adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md`](../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md), [`docs/adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md`](../adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md), [`docs/features/QLICKHUB-PRODUCT-MCP/README.md`](../features/QLICKHUB-PRODUCT-MCP/README.md), [`docs/features/QLICKHUB-PRODUCT-MCP/contracts.md`](../features/QLICKHUB-PRODUCT-MCP/contracts.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `McpPublishFeatureInputSchema`, `McpPublishFeatureResultSchema`, `canonicalPublishPayloadString`, `featureSpecService.publishFromGroomed`, `clientIdOf`, `publishGroomedFeature`, dan tool MCP `publish_feature`. Tidak mengubah route REST `/v1/*` maupun schema DB.
- **Authorization impact:** Wajib token OAuth 2.1 `mcp` + membership aktif ber-role Planner (`owner`/`admin`/`po`) pada Workspace non-arsip target; `tools/list` terfilter `K4` (Dev `-32602`, PO/Dev hybrid di Workspace Dev `FORBIDDEN:`).
- **Migration risk:** None (`0` migrasi baru; `migrations:prod:check` sinkron `20261215000108-create-mcp-oauth-store.cjs`).

## Changed files

- `packages/contracts/src/mcpGrooming.ts`, `packages/contracts/src/mcpGrooming.test.ts` — skema publish `P3`, kanonikalisasi payload, dan unit test kontrak.
- `apps/api/src/modules/featureSpecs/featureSpecService.ts` — helper `buildReviewedDraftContents`, `resolveIdempotentPublish`, dan `publishFromGroomed` atomik ber-audit `agent`/`mcp`.
- `apps/api/src/modules/mcp/mcpTokenVerifier.ts`, `mcpGroomingService.ts`, `mcpServerFactory.ts` — `clientIdOf`, `publishGroomedFeature`, dan registrasi `publish_feature` (`readOnlyHint: false`, `idempotentHint: true`) di bawah guard `K4`.
- `apps/api/src/modules/mcp/__tests__/mcpP3Unit.test.ts`, `mcpP3PublishPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts` — unit & PG integration tests `AC-3.1`–`AC-3.4` serta pembaruan assertion 8 tool Planner.
- `docs/features/QLICKHUB-PRODUCT-MCP/{contracts.md,README.md,breakdown.md,testing.md,phases/PHASE-03.md}`, `TODO.md`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P3.json`, dan laporan ini.

## Validation

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` Vite `1878` modul; exit `0`).
- `npm run validate` — lulus (`docs:check` `12/12`, `docsys:test` `25 pass / 0 fail / 4 skipped (# browser unavailable)`, `docs:completeness` `71` baseline / `0 baru`, `eslint` `0` error & `15` warning web pra-ada, `typecheck`, `sdlc:test` `10/10`, `migrations:prod:test` `5/5`, `agent:policy:test` `22/22`, `tier:test` `5/5`, `theme:check`, `env:examples:test` `5/5`, `env:examples:check`).
- `npm --prefix packages/contracts run test` — `116 passed, 0 failed, 0 skipped` (`29 suites`).
- `npm --prefix apps/web run test` — `180 passed (180)` file, `1040 passed (1040)` test.
- `npm --prefix apps/api run test:integration` (DB PostgreSQL disposable bersih bermigrasi kanonikal) — `849 passed, 0 failed, 0 skipped` (`177 suites`, termasuk `35/35` test MCP `P1a`+`P1b`+`P2`+`P3`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.

## Risks or follow-up

- Endpoint `/mcp` tetap passthrough (`404`) sampai `MCP_OAUTH_ENABLED=true` diaktifkan pasca slice bantuan assign (`P6`) dan UAT Preview/Production (`P4/P5`).
- Slice berikutnya sebelum `P4/P5` UAT client adalah Approval Window **`P6`** (`find_available_assignees` + `check_assignment_conflict` berbasis `K9 = a` & redaksi `AUTH-011`).

## Human decision summary

Slice `P3` memenuhi `AC-3.1`–`AC-3.4` (`publish_feature` atomik, replay & concurrency idempotency, payload conflict, rollback full TX, serta audit `actor=agent, via=mcp` tanpa token) tanpa migrasi DB baru dan lulus penuh pada DB disposable PostgreSQL (`849/849`). PR **Tier 2** menunggu `CI/verify` dan label `owner-approved` dari Owner (`AI-020`), lalu siap meminta Approval Window `P6`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`P1a` PR #190, `P1b` PR #193, & `P2` PR #194 merged; `P3` built & verified pada `feat/mcp-p3-publish`, siap PR Tier 2; lanjut `P6` bantuan assign `K9 = a`).
