# QLICKHUB-PRODUCT-MCP — Build Phase P3 (Publish Atomik `publish_feature`, Idempotency & Audit MCP)

**Status:** Kandidat teruji
**Baseline:** `origin/main` @ `9e52b219` (pasca `PR #194` / `P2`)
**Worktree & Branch:** `.worktrees/wt-mcp-p3-publish` · `feat/mcp-p3-publish`
**WRA:** 7/16 (`Ready` — dalam batas `<= 8/16` G3 Breakdown, Opsi A `0` migrasi)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P3

- **Persetujuan Owner:** `ok jalankan` (2026-12-16) terhadap rencana & Approval Window slice `P3` (`QLICKHUB-PRODUCT-MCP-P3`, Opsi A tanpa migrasi DB baru) beserta pembersihan worktree merged `.worktrees/wt-mcp-p2-preview` / branch `feat/mcp-p2-preview`.
- **Ruang lingkup:**
  1. Kontrak publish `P3` di [mcpGrooming.ts](../../../../packages/contracts/src/mcpGrooming.ts) (`McpPublishFeatureInputSchema`, `McpPublishFeatureResultSchema`, `canonicalPublishPayloadString`) dan unit test [mcpGrooming.test.ts](../../../../packages/contracts/src/mcpGrooming.test.ts).
  2. Ekstraksi helper `buildReviewedDraftContents` & method atomik `featureSpecService.publishFromGroomed` di [featureSpecService.ts](../../../../apps/api/src/modules/featureSpecs/featureSpecService.ts) (satu transaksi PostgreSQL menciptakan root Feature, `FeatureSpec` berstatus `applied` + `applyFingerprint` unik `mcp_publish_v1`, Product Brief draft, Requirement, Acceptance Criteria, Subtask via `createTaskInTransaction`, `FeatureSpecVersion` `actorType: 'agent', via: 'mcp'` dengan `publishPayloadDigest`, dan `TaskActivity` `feature_spec.applied` + `featureUrl`/`featurePath`).
  3. Penambahan `clientIdOf(authInfo)` pada [mcpTokenVerifier.ts](../../../../apps/api/src/modules/mcp/mcpTokenVerifier.ts), `publishGroomedFeature` pada [mcpGroomingService.ts](../../../../apps/api/src/modules/mcp/mcpGroomingService.ts), dan registrasi `publish_feature` (`readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false`) terfilter `K4` pada [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts).
  4. Unit test [mcpP3Unit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP3Unit.test.ts), integration test PostgreSQL [mcpP3PublishPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP3PublishPostgresIntegration.test.ts), dan pembaruan assertion 8 tool Planner pada [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), helper assign (`P6`), env Production, penambahan label `owner-approved`, atau perubahan pada `codex/prd-mermaid-studio` / `.worktrees/wt-mcp-spike-harden`.

## Deviasi atau Catatan Implementasi

- **Opsi A (`0` migrasi):** Scope idempotency `[workspaceId, actorId, idempotencyKey]` memanfaatkan kolom eksisting `feature_specs.apply_fingerprint` (`TEXT UNIQUE`) dengan prefix domain `'mcp_publish_v1'`, sedangkan pencocokan payload memakai `publishPayloadDigest` SHA-256 kanonis di `feature_spec_versions.snapshot`. Concurrent retries aman di PostgreSQL `READ COMMITTED`: transaksi kedua yang bertabrakan di unique constraint me-rollback mutasinya, lalu membaca ulang receipt pemenang via `resolveIdempotentPublish`.
- Sesuai behavior eksisting `persistReviewedDraftInTransaction`, Product Brief yang tercipta saat publish berstatus `draft` sehingga `FeatureReadinessBaselineModel` belum otomatis terbentuk sebelum PO menyetujui Brief (`productBriefApproved`).

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** Memakai ulang `buildReviewedDraftContents`, `createTaskInTransaction`, `persistReviewedDraftInTransaction`, `writeVersion`, `logActivity`, `inspectPrdDiagrams`, `requirePlannerMember`, dan format rute UI `/work/features/${task.id}` (tanpa jalur persistensi atau aturan jadwal paralel).
- **Idempotency & rollback:** Replay sekuensial maupun balapan konkurensi `Promise.all` mengembalikan receipt identik (`replayed: true`), reuse key dengan payload berbeda mengembalikan `CONFLICT:`, dan kegagalan di tengah transaksi (`deliveryArea` salah) maupun injeksi error pra-commit (`beforeCommit`) me-rollback seluruh tabel domain ke jumlah tepat sebelum panggilan.
- **Boundary & keamanan:** Workspace/Folder arsip ditolak sebelum tulis; Dev murni tidak melihat `publish_feature` (`K4`, `-32602`), PO/Dev hybrid di Workspace Dev ditolak `FORBIDDEN:`, dan metadata audit `feature_spec.applied` terverifikasi bebas token OAuth.

## Verifikasi Slice P3

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` 1878 modul).
- `npm run validate` — lulus (`docs:check` 12/12, `docsys:test` 25 pass / 0 fail / 4 skipped browser unavailable, `docs:completeness` 71 baseline / 0 baru, `eslint` 0 error / 15 warning web pra-ada, `typecheck`, `sdlc:test` 10/10, `migrations:prod:test` 5/5, `agent:policy:test` 22/22, `tier:test` 5/5, `theme:check`, `env:examples:test` 5/5, `env:examples:check`).
- `npm --prefix packages/contracts run test` — `116 passed, 0 failed, 0 skipped` (`29 suites`, termasuk unit test kontrak `P3` di `mcpGrooming.test.ts`).
- `npm --prefix apps/web run test` — `180 passed (180)` file, `1040 passed (1040)` test.
- `npm --prefix apps/api run test:integration` (pada DB PostgreSQL disposable bersih bermigrasi kanonikal) — `849 passed, 0 failed, 0 skipped` (`177 suites`, termasuk `35/35` test MCP `P1a`+`P1b`+`P2`+`P3`).
- `npm run quality:test` — `19 passed, 0 failed, 0 skipped`.
- `npm run migrations:prod:check` — `Production is up to date (20261215000108-create-mcp-oauth-store.cjs)`.
- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `quality/**`; menunggu `CI/verify` + label `owner-approved` dari Owner).
