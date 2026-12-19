# QLICKHUB_MCP_P13A_SPECS_REQ — Laporan Slice P13a (`S4a`: Folders, Feature Specs [non-Gemini], & Requirements/AC)

## Task

`QLICKHUB-PRODUCT-MCP-P13A`: implementasi Wave 2 Slice `P13a` (`S4a` — `5` tool read-only Shared non-`support` & `13` tool write Planner-only untuk Folders, Feature Specs non-Gemini, & Requirements/Acceptance Criteria), dengan **Opsi A + Opsi 1** (`0` migrasi DB baru, `0` perubahan UI `apps/web`, mengecualikan `P13b` Product Brief/QA Docs/Traceability, mengecualikan 4 generator Gemini `generate_spec_*` `K11 = Opsi 1`, larangan `'delete'`/`confirmation` `K6`, dan pagar `AI-021`).

## Outcome

Planner (`Owner`, `Admin`, `PO`) kini dapat mengelola struktur Folder, menyusun/menjawab pertanyaan/menerapkan Feature Spec, serta mengelola Requirement & Acceptance Criteria termasuk koreksi massal `'unlink' | 'deprecate'` melalui MCP, sementara role non-Planner aktif (`Developer`, `QA`) dapat membaca Feature Specs, pertanyaan klarifikasi, Requirements, dan Acceptance Criteria dengan pemblokiran role `support`:

1. **Kontrak & Pagar `K6` / `AI-021` (`@qlick/contracts`):**
   - `packages/contracts/src/mcpRead.ts`: `McpListFeatureSpecs*`, `McpListSpecQuestions*`, `McpListRequirements*`, `McpGetRequirement*`, `McpListAcceptanceCriteria*`.
   - `packages/contracts/src/mcpWrite.ts`: `13` skema input/result (`McpCreateFolder*` s.d. `McpBulkCorrectTaskRequirements*`), `MCP_P13A_TOOL_VISIBILITY` (`13` aturan Planner-only, gabungan `51` aturan pada `MCP_WRITE_TOOL_VISIBILITY`), pengetatan `.trim().min(1)` pada skema MCP Requirement/AC agar input kosong/spasi ditolak `BAD_REQUEST:` sebelum DB tanpa mengubah REST, serta pembatasan `McpBulkCorrectTaskRequirementsInputSchema` pada `action: 'unlink' | 'deprecate'` tanpa `'delete'` atau `confirmation` (`K6`).
2. **Read Tools (`5` tool `readOnlyHint: true`, Shared non-`support`):**
   - `list_feature_specs`, `list_spec_questions`, `list_requirements`, `get_requirement`, dan `list_acceptance_criteria` terdaftar di `SHARED_READ_TOOLS` (`Owner 79`, `PO 68`, `Dev 45`, `QA 63`, `support 3`), serta dilindungi `assertNonSupportWorkspaceMember` di `mcpReadService.ts` untuk memblokir `support`-only secara eksplisit (`FORBIDDEN:`).
3. **Write Tools (`13` tool `readOnlyHint: false`, `destructiveHint: false`, Planner-only) + Audit Atomik:**
   - Folders (`4`): `create_folder`, `update_folder`, `move_folder`, `archive_folder` (`archivedAt`, tanpa hard delete).
   - Feature Specs non-Gemini (`4`): `create_feature_spec`, `update_feature_spec_section` (optimistic locking `version`), `answer_spec_question` (`TaskActivityModel` `feature_spec.question_answered` ketika ada `auditMetadata`), `apply_feature_spec` (idempoten lewat `idempotencyKey`).
   - Requirements & AC (`5`): `create_requirement`, `update_requirement`, `create_acceptance_criterion`, `update_acceptance_criterion`, `bulk_correct_task_requirements` (`'unlink' | 'deprecate'` saja).
   - Seluruh write memanggil `assertWorkspaceActive` (`CONFLICT:` pada Workspace arsip), menegakkan `isPlanner`, mencantumkan kewajiban konfirmasi (`K3 = a`), dan mempropagandakan `{ actorType: 'agent', via: 'mcp', clientId }` atomik dalam transaksi PostgreSQL (`folderService.ts`, `featureSpecService.ts`, `featureSpecAiService.ts`, `requirementService.ts`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P13a` (`S4a`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-13A](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-13A.md)).
- **Work Readiness Assessment:** `7/16`, `Ready` untuk E2 + E3 (`5` read + `13` write, `0` migrasi DB, `0` perubahan UI `apps/web`).
- **User plan approval:** Disetujui Owner melalui `ok jalankan` (`2026-12-18`, **Opsi A + Opsi 1**) sebagai PR Tier 2 terpisah setelah merge `PR #244` (`P12` `56e436c5`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/{featureSpecs,folders,mcp,requirements}/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P13A.json`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, tanpa `generate_spec_*` `K11 = Opsi 1`, tanpa `delete` `K6`, PR Tier 2 menunggu label `owner-approved`).
- **Agent capability and access:** Menulis kontrak, propagasi `auditMetadata`/`actorId` opsional internal pada domain services, `5` read + `13` write tool MCP, unit/integration test PG di `.worktrees/wt-mcp-p13a-specs-req`, serta memverifikasi build, contracts, web unit, disposable PG full suite, clean migrations, dan quality/SDLC gates; UAT E4 nyata di Production menunggu merge PR Tier 2.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-13` `P13a` (`5` read Feature Spec & Requirement/AC) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpRead.test.ts`, `mcpP13aUnit.test.ts`, PG `mcpP13aSpecsReqPostgresIntegration.test.ts` (parity REST + blok `support`-only `FORBIDDEN:`) | Accepted for E2+E3 |
| `REQ-13` `P13a` (`13` Planner write Folders, Feature Specs non-Gemini, & Requirements/AC) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpWrite.test.ts`, `mcpP13aUnit.test.ts`, PG `mcpP13aSpecsReqPostgresIntegration.test.ts` (Folder lifecycle + `archivedAt` + audit, Feature Spec Plan→PRD→Task + stale `409 CONFLICT:` + `answer_spec_question` + idempotent `apply_feature_spec`, Req/AC + `bulk_correct_task_requirements` `'deprecate'`/`'unlink'` tanpa `'delete'`, arsip `CONFLICT:`, Dev/QA `FORBIDDEN:`) | Accepted for E2+E3 |
| `K4` `tools/list` (`79`/`68`/`45`/`63`/`3`), `K6` exclusion, & `K11 = Opsi 1` | E2 + E3 / E2 + E3 | `mcpP13aSpecsReqPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, & [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) | Accepted for E2+E3 |

- **Evidence outcomes:** Seluruh uji kontrak, unit, web (`1128/1128`), migrasi bersih, quality/SDLC gates, serta suite penuh integrasi PostgreSQL (`908 passed, 0 failed, 0 skipped` di `196 suites` pada `160` berkas uji `apps/api`) lulus pasca-rebase ke `origin/main @ be3d94d5` (dirinci pada Validation di bawah).
- **Change Impact Map:** `Cross-boundary (contracts + folder/featureSpec/requirement auditMetadata + MCP server + docs)` — zero perubahan perilaku REST/UI/DB schema.
- **Decision Snapshot:** Mengetatkan `.trim().min(1)` pada skema MCP di `mcpWrite.ts` ketimbang mengubah `requirement.ts` REST agar validasi ketat `BAD_REQUEST:` terjadi sebelum query DB tanpa memutus kompatibilitas REST; menambahkan `assertNonSupportWorkspaceMember` di `mcpReadService.ts` agar role `support` terblokir di boundary call meskipun service domain dasar mengizinkan active members.
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `folderService`, `featureSpecService`, `featureSpecAiService.answerQuestion`, `requirementService`, `assertWorkspaceActive`, `requireActiveMember`, dan `buildMcpAuditMetadata`.
  - _Duplicate/overlap:_ Zero duplikasi aturan policy maupun tumpang tindih dengan `P13b` / `QA-KPI-DATA`.
  - _Obsolete/unused code & documentation:_ Memecah `P13` menjadi `P13a` & `P13b` di `breakdown.md` & `contracts.md`, serta memperbarui role counts (`79`/`68`/`45`/`63`/`3`) di `setup.md`, `testing.md`, `README.md`, dan `TODO.md`.
  - _Boundary & best practice:_ Field `AI-021` & aksi `K6` (`delete`, `confirmation`) tidak terdaftar; 4 generator Gemini `K11 = Opsi 1` tidak terdaftar di `P13a`.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `DOMAIN-005`, `ADR-036`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `5` tool read (`list_feature_specs`, `list_spec_questions`, `list_requirements`, `get_requirement`, `list_acceptance_criteria`) & `13` tool write Planner (`create_folder`, `update_folder`, `move_folder`, `archive_folder`, `create_feature_spec`, `update_feature_spec_section`, `answer_spec_question`, `apply_feature_spec`, `create_requirement`, `update_requirement`, `create_acceptance_criterion`, `update_acceptance_criterion`, `bulk_correct_task_requirements`) pada `/mcp`; REST `/v1` kompatibel penuh.
- **Authorization impact:** Menjaga seluruh policy REST (`Planner`-only pada write Folder/FeatureSpec/Requirement/AC & `bulk_correct_task_requirements`, pemblokiran `support`-only pada seluruh `5` tool read P13a via `assertNonSupportWorkspaceMember`, Workspace arsip `CONFLICT:`), larangan `K6` (zero delete), pengecualian `K11 = Opsi 1`, serta pagar `AI-021`.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `packages/contracts/src/{mcpRead.ts,mcpRead.test.ts,mcpWrite.ts,mcpWrite.test.ts}` — skema input/result `P13a`, pengetatan `.trim().min(1)` Requirement/AC, `MCP_P13A_TOOL_VISIBILITY` (`51` total write visibility rules), pembatasan `'unlink' | 'deprecate'` pada `bulk_correct_task_requirements`, dan uji kontrak/pagar `AI-021`/`K6`.
- `apps/api/src/modules/{featureSpecs,folders,requirements}/**` — dukungan opsional internal `options?: { actorId?; auditMetadata }` atomik untuk mencatat `{ actorType: 'agent', via: 'mcp', clientId }` pada `FolderActivityModel`, `FeatureSpecVersionModel`, `feature_spec.question_answered`, AC, dan koreksi bulk Requirement.
- `apps/api/src/modules/mcp/{mcpReadService.ts,mcpReadToolRegistrations.ts,mcpWriteService.ts,mcpWriteToolRegistrations.ts}` — handler `assertNonSupportWorkspaceMember`, guard `isPlanner` & `assertWorkspaceActive`, registrasi `K4` untuk `18` tool `P13a`.
- `apps/api/src/modules/mcp/__tests__/{mcpP13aUnit.test.ts,mcpP13aSpecsReqPostgresIntegration.test.ts,mcpP1bToolsPostgresIntegration.test.ts,mcpP11BugReadWritePostgresIntegration.test.ts,mcpP12TaskReadinessPostgresIntegration.test.ts}` — unit & PostgreSQL integration tests serta pembaruan role counts (`79`/`68`/`45`/`63`/`3`).
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-13A.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P13A.json`, `docs/reports/QLICKHUB_MCP_P13A_SPECS_REQ_2026-12-18.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan pembaruan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p13a-specs-req` (`feat/mcp-p13a-specs-req`, ter-rebase bersih di atas `origin/main` @ `be3d94d5`, `0` migrasi baru; `0` file kode/test berubah pasca laporan ini):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` dengan `1899 modules transformed`).
- `npm --prefix packages/contracts run test` — **`134 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk uji kontrak `mcpRead.test.ts` & `mcpWrite.test.ts`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 188 passed (188)`**, **`Tests 1128 passed (1128)`**.
- Suite penuh `apps/api` (`db:migrate --env test` & `node --test --test-concurrency=1` pada PostgreSQL lokal disposable bersih `qa_management_test_p13a_rebase_5354`) — **`908 passed, 0 failed, 0 skipped`** (`196 suites` lintas `160` berkas uji, termasuk `mcpP13aUnit.test.ts`, `mcpP13aSpecsReqPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts` `79`/`45`, `mcpP7ReadPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, `featureSpecApiIntegration.test.ts`, `featureSpecApplyApiIntegration.test.ts`, `folderApiIntegration.test.ts`, `requirementApiIntegration.test.ts`, dan `dataApiLockdownMigration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_5171.`**
- `npm run validate` — lulus:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68 gap (DS-R01=59, DS-R03=9); 68 sudah di baseline, 0 baru, 2 sudah beres.`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0 errors, 15 warnings` pra-eksisting di `apps/web`), & `typecheck` (`@qlick/contracts`, `@qlick/api`, `@qlick/web`) — lulus.
- `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, & `node scripts/checkTier.mjs --base origin/main` — diverifikasi pada commit final sebelum push (`Tier 2`).

## Risks or follow-up

- Slice `P13b` (`S4b`: Product Brief, QA Docs, Traceability) serta `P14`–`P16` (`S5`–`S7`) akan diajukan per Approval Window terpisah setelah review/merge `P13a`; `QLICKHUB-PRODUCT-MCP` G5/G6 tetap menunggu UAT client E4 nyata di Production.

## Human decision summary

Slice `P13a` (`S4a`) menghadirkan `5` tool read & `13` tool write Planner-only untuk Folder, Feature Spec (tanpa generator Gemini), Requirement, dan Acceptance Criteria (termasuk `bulk_correct_task_requirements` `'unlink' | 'deprecate'` tanpa `'delete'`) dengan audit `{ actorType: 'agent', via: 'mcp', clientId }` dan `0` migrasi DB. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.
