# QLICKHUB_MCP_P14_QA_ADVANCED — Laporan Slice P14 (`S5`: QA Test Management Lanjutan)

## Task

`QLICKHUB-PRODUCT-MCP-P14`: implementasi Wave 2 Slice `P14` (`S5` — `4` tool read-only `qa`-only & `1` tool write `qa`-only untuk QA Test Management Lanjutan: `list_qa_test_cycles`, `get_test_case_version_ac`, `get_test_case_activity`, `validate_test_scope`, dan `update_test_case_version_ac`), dengan `0` migrasi database, `0` perubahan UI `apps/web`, larangan `K6` (zero `deleteTestCase`, Sheet/CSV import, `qrisSandbox`), dan pagar `AI-021`.

## Outcome

QA Engineer (`qa`-only) kini dapat mengelola seluruh siklus Test Case lanjutan melalui MCP sambil mempertahankan isolasi role ketat (`Owner`/`Admin`/`PO`/`Dev`/`support` diblokir `FORBIDDEN:` dan tidak melihat kelima tool pada `tools/list`):

1. **Kontrak & Pagar `K4` / `AI-021` (`@qlick/contracts`):**
   - `packages/contracts/src/mcpRead.ts`: `McpListQaTestCyclesInputSchema`/`ResultSchema`, `McpGetTestCaseVersionAcInputSchema`/`ResultSchema`, `McpGetTestCaseActivityInputSchema`/`ResultSchema`, `McpValidateTestScopeInputSchema`/`ResultSchema`.
   - `packages/contracts/src/mcpWrite.ts`: `McpUpdateTestCaseVersionAcInputSchema` (dengan `.strict()` hingga elemen array `mappings[]` plus aturan wajib alasan saat `mappingStatus === 'excluded'` dan larangan alasan saat `'mapped'`), `McpUpdateTestCaseVersionAcResultSchema`, `MCP_P14_TOOL_VISIBILITY` (`c => c.isQa`), dan total `57` aturan pada `MCP_WRITE_TOOL_VISIBILITY`.
2. **Read Tools (`4` tool `readOnlyHint: true`, `qa`-only dalam `QA_READ_TOOLS`):**
   - `list_qa_test_cycles` (`membership.role === 'qa'` + `assertTaskReadable` `ADR-043`, mendukung filter opsional `qaSubtaskId`).
   - `get_test_case_version_ac` (`membership.role === 'qa'` + `testManagementService.listTestCaseVersionAcceptanceCriteria`).
   - `get_test_case_activity` (`membership.role === 'qa'` + `testManagementService.listTestCaseActivity`).
   - `validate_test_scope` (`testManagementService.validateTestCaseScope` dry-run tanpa mutasi DB, internal `assertCanCreateTestCase` khusus `qa`).
3. **Write Tool (`1` tool `readOnlyHint: false`, `destructiveHint: false`, `qa`-only) + Audit Atomik:**
   - `update_test_case_version_ac` (`assertWorkspaceActive` + `testManagementService.replaceTestCaseVersionAcceptanceCriteria`), menolak versi non-`draft` dengan `409 CONFLICT:`, menyimpan `{ actorType: 'agent', via: 'mcp', clientId }` ke `TestCaseActivityModel.metadata` (`test_case_ac_mapped` / `test_case_ac_excluded`).
   - Katalog role pasca-`P14`: **Owner `90`** (`45`/`45`), **PO `77`** (`40`/`37`), **Dev `51`** (`35`/`16`), **QA `78`** (`45`/`33`), **`support` `3`** (`3`/`0`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P14` (`S5`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-14](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-14.md)).
- **Work Readiness Assessment:** `5/16`, `Ready` untuk E2 + E3 (`4` read + `1` write `qa`-only, `0` migrasi DB, `0` perubahan UI `apps/web`).
- **User plan approval:** Disetujui Owner melalui `ok jalankan` (`2026-12-19`) sebagai PR Tier 2 terpisah setelah merge `PR #258` (`P13b` `287f803c`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/{mcp,testManagement}/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P14.json`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, zero `deleteTestCase` / Sheet / `qrisSandbox`, PR Tier 2 menunggu label `owner-approved`).
- **Agent capability and access:** Menulis kontrak, propagasi `options.auditMetadata` ke `TestCaseActivityModel.metadata`, `4` read + `1` write tool `qa`-only, unit & integration tests PostgreSQL di `.worktrees/wt-mcp-p14-qa-advanced`, serta menjalankan verifikasi penuh pada repositori dan PostgreSQL disposable; UAT E4 nyata di Production menunggu merge PR Tier 2.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-14` `P14` (`4` read `qa`-only: test cycles, version AC, activity, validate scope) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpRead.test.ts`, `mcpP14Unit.test.ts`, PG `mcpP14QaAdvancedPostgresIntegration.test.ts` (parity REST `qa-test-cycles`, `acceptance-criteria`, `activity`, `validate-scope`, & penolakan `Owner`/`PO`/`Dev`/`support`) | Accepted for E2+E3 |
| `REQ-14` `P14` (`update_test_case_version_ac` draft-only + audit `via: 'mcp'`) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpWrite.test.ts`, `mcpP14Unit.test.ts` (pengetatan item array `.strict()` & `excluded` tanpa alasan), PG `mcpP14QaAdvancedPostgresIntegration.test.ts` (draft mapped/excluded + `TestCaseActivityModel.metadata`, non-draft `CONFLICT:`, arsip `CONFLICT:`, non-QA `FORBIDDEN:`) | Accepted for E2+E3 |
| `K4` `tools/list` (`90`/`77`/`51`/`78`/`3`), `K6` zero delete, & `AI-021` bans | E2 + E3 / E2 + E3 | `mcpP14QaAdvancedPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, `mcpP13aSpecsReqPostgresIntegration.test.ts`, `mcpP13bBriefDocsTracePostgresIntegration.test.ts`, & [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) | Accepted for E2+E3 |

- **Evidence outcomes:** Seluruh uji kontrak, unit, web (`1128/1128`), migrasi bersih, quality/SDLC gates, serta suite penuh integrasi PostgreSQL (`918 passed, 0 failed, 0 skipped` di `200 suites` pada `164` berkas uji `apps/api`) lulus di atas `origin/main @ 287f803c` (dirinci pada Validation di bawah).
- **Change Impact Map:** `Cross-boundary (contracts + testManagementService + MCP server + docs)` — zero perubahan perilaku REST/UI/DB schema.
- **Decision Snapshot:** Menempatkan `validate_test_scope` dalam `QA_READ_TOOLS` (`readOnlyHint: true`, zero mutasi DB) bersama 3 read tool lainnya agar seragam dengan `assertCanCreateTestCase(membership.role)` pada `testManagementService.validateTestCaseScope`; memperketat elemen array `mappings[]` dengan `.strict()` di `@qlick/contracts` tanpa memutus kompatibilitas REST.
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `testManagementService`, `assertTaskReadable`, `requireActiveMember`, `assertWorkspaceActive`, dan `buildMcpAuditMetadata`.
  - _Duplicate/overlap:_ Zero duplikasi aturan policy maupun tumpang tindih dengan `QA-KPI-DATA` / `P8b`.
  - _Obsolete/unused code & documentation:_ Memperbarui katalog tool (`90`/`77`/`51`/`78`/`3`), `57` write rules, status `P13b`/`P14`, dan `TODO.md`.
  - _Boundary & best practice:_ Zero field `AI-021`, zero `deleteTestCase` (`K6`), elemen `mappings[]` tervalidasi ketat sebelum DB, serta penolakan non-draft & non-QA teruji.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-043`, `ADR-052`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `4` tool read (`list_qa_test_cycles`, `get_test_case_version_ac`, `get_test_case_activity`, `validate_test_scope`) & `1` tool write (`update_test_case_version_ac`) khusus QA pada `/mcp`; REST `/v1` kompatibel penuh.
- **Authorization impact:** Menjaga seluruh policy REST (`qa`-only `assertCanCreateTestCase` / `membership.role === 'qa'`, `ADR-043` via `assertTaskReadable` pada `list_qa_test_cycles`, draft-only `CONFLICT:` pada `update_test_case_version_ac`, Workspace arsip `CONFLICT:`) serta pagar `AI-021`.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `packages/contracts/src/{mcpRead.ts,mcpRead.test.ts,mcpWrite.ts,mcpWrite.test.ts}` — skema input/result `P14`, `.strict()` hingga elemen array `mappings[]`, `MCP_P14_TOOL_VISIBILITY` (`57` total aturan write), dan uji kontrak `K4`/`AI-021`.
- `apps/api/src/modules/testManagement/testManagementService.ts` — propagasi `options.auditMetadata` ke `TestCaseActivityModel.metadata` pada `replaceTestCaseVersionAcceptanceCriteria`.
- `apps/api/src/modules/mcp/{mcpReadService.ts,mcpReadToolRegistrations.ts,mcpWriteService.ts,mcpWriteToolRegistrations.ts}` — handler & registrasi `K4` untuk `5` tool `P14`.
- `apps/api/src/modules/mcp/__tests__/{mcpP14Unit.test.ts,mcpP14QaAdvancedPostgresIntegration.test.ts,mcpP11BugReadWritePostgresIntegration.test.ts,mcpP12TaskReadinessPostgresIntegration.test.ts,mcpP13aSpecsReqPostgresIntegration.test.ts,mcpP13bBriefDocsTracePostgresIntegration.test.ts}` — unit & PostgreSQL integration tests serta pembaruan role count QA (`73` -> `78`).
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-14.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P14.json`, `docs/reports/QLICKHUB_MCP_P14_QA_ADVANCED_2026-12-19.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan pembaruan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p14-qa-advanced` (`feat/mcp-p14-qa-advanced` di atas `origin/main` @ `287f803c`, `0` migrasi baru; `0` file kode/test berubah pasca laporan ini):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` dengan `1899 modules transformed`).
- `npm --prefix packages/contracts run test` — **`138 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk uji kontrak `mcpRead.test.ts` & `mcpWrite.test.ts`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 188 passed (188)`**, **`Tests 1128 passed (1128)`**.
- Suite penuh `apps/api` (`db:migrate --env test` & `node --test --test-concurrency=1` pada PostgreSQL lokal disposable bersih `qa_management_test_p14_94385`) — **`918 passed, 0 failed, 0 skipped`** (`200 suites` lintas `164` berkas uji, termasuk `mcpP14Unit.test.ts`, `mcpP14QaAdvancedPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP7ReadPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, `mcpP13aSpecsReqPostgresIntegration.test.ts`, `mcpP13bBriefDocsTracePostgresIntegration.test.ts`, dan `testManagementApiIntegration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_20252.`**
- `npm run validate` — lulus:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0 errors, 15 warnings` pra-eksisting di `apps/web`), & `typecheck` (`@qlick/contracts`, `@qlick/api`, `@qlick/web`) — lulus.
- `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, & `node scripts/checkTier.mjs --base origin/main` — diverifikasi pada commit final sebelum push (`Tier 2`).

## Risks or follow-up

- Slice lanjutan Wave 2 **`P15` (`S6`)**, **`P16` (`S7`)**, serta irisan `QA-KPI-DATA` (`KD-P2`, `KD-P3`) akan diajukan per Approval Window terpisah pasca-merge `P14`; `QLICKHUB-PRODUCT-MCP` G5/G6 tetap menunggu UAT client E4 nyata di Production.

## Human decision summary

Slice `P14` (`S5`) menghadirkan `4` tool read & `1` tool write khusus `QA` untuk daftar QA test cycle, mapping Acceptance Criteria versi Test Case draft, audit aktivitas Test Case, dan validasi scope Requirement/QA Subtask via MCP tanpa `deleteTestCase` (`K6`), import Sheet/CSV, maupun migrasi DB baru. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.
