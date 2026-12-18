# QLICKHUB_MCP_P12_TASK_READINESS — Laporan Slice P12 (`S3`: Task, Links & Readiness Pack)

## Task

`QLICKHUB-PRODUCT-MCP-P12`: implementasi Wave 2 Slice `P12` (`S3` — `6` tool read Task/Links/Readiness/Handoff & `15` tool write Task CRUD/Links PO/Readiness Findings/`remind_po`), dengan `0` migrasi database baru, `0` perubahan UI `apps/web`, menjaga Developer `K10 = a` (read-only Task Links), larangan `K6` (zero delete tools & zero `recordGovernanceDecision`), dan pagar `AI-021`.

## Outcome

Seluruh peran aktif non-`support` (dengan batas `AUTH-013`, `AUTH-016`, `K10 = a`, `K6`, & `AI-021`) kini dapat membaca maupun mengeksekusi alur Feature/Subtask, link referensi PO, relasi lintas task, readiness finding/consensus triage, serta pengingat PO lewat MCP:

1. **Kontrak & Pagar `AI-021` / `K6` (`@qlick/contracts`):**
   - `packages/contracts/src/task.ts`: ekstraksi `UpdateTaskFieldsSchema` dan `TaskListQueryFieldsSchema` tanpa mengubah perilaku REST.
   - `packages/contracts/src/mcpRead.ts`: `McpListTasks*`, `McpGetAcceptanceChecks*`, `McpListTaskLinks*`, `McpFeatureTaskScopeInputSchema`, `McpGetFeatureReadiness*`, `McpListReadinessFindings*`, `McpGetFeatureHandoffs*`.
   - `packages/contracts/src/mcpWrite.ts`: `15` skema input/result (`McpCreateTask*` s.d. `McpRemindPo*`) dan `MCP_P12_TOOL_VISIBILITY` (`15` aturan, total `38` aturan pada `MCP_WRITE_TOOL_VISIBILITY`), menolak `.strict()` field terlarang `AI-021` serta meniadakan `delete_*` / `recordGovernanceDecision` (`K6`).
2. **Read Tools (`6` tool `readOnlyHint: true`, Shared non-`support`):**
   - `list_tasks` (menegakkan `assertTaskReadable` pada `parentTaskId` dan memblokir cross-`assigneeId` untuk non-Planner sesuai `AUTH-013`), `get_acceptance_checks`, `list_task_links`, `get_feature_readiness`, `list_readiness_findings`, dan `get_feature_handoffs`.
3. **Write Tools (`15` tool `readOnlyHint: false`, `destructiveHint: false`) + Audit Atomik:**
   - Seluruh write memanggil `assertWorkspaceActive` (`409 CONFLICT:` pada Workspace arsip) dan mempropagandakan `{ actorType: 'agent', via: 'mcp', clientId }` atomik dalam transaksi PostgreSQL (`taskLifecycle.ts`, `taskService.ts`, `taskDiscussionService.ts`, `taskRelations.ts`, `taskLinkService.ts`, `requirementFindingService.ts`, `testManagementService.ts`), sementara `mcpServerFactory.ts` meneruskan prefix `TOO_MANY_REQUESTS:` untuk cooldown 24 jam `remind_po`.
   - Planner (`Owner`/`Admin`/`PO`): `create_subtask`, `move_task`, `create_task_relation` (`AUTH-016`), `add_task_link`/`update_task_link` (`K10 = a` — tersembunyi & `FORBIDDEN:` bagi Developer), `resolve_readiness_finding`.
   - QA: `create_task` (wajib izin aktif `TaskCreationPermissionModel`), `complete_qa_review` (approval atomik `in_review` Developer subtasks + `qaSubtask` done melewati `assertQaCompletionGate`), `remind_po` (bersama Planner).
   - Shared non-`support`: `update_task`, `complete_task`, `update_comment` (`authorId`-only), `create_readiness_finding`, `clarify_readiness_finding`, `triage_readiness_finding`.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P12` (`S3`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-12](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-12.md)).
- **Work Readiness Assessment:** `7/16`, `Ready` untuk E2 + E3 (`6` read + `15` write, `0` migrasi DB, `0` perubahan UI `apps/web`).
- **User plan approval:** Disetujui Owner melalui `ok jalankan` (`2026-12-18`, **Opsi A + Opsi 1**) sebagai PR Tier 2 terpisah setelah merge `PR #233` (`P10`) dan `PR #235` (`P11`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/{featureReadiness,mcp,tasks,testManagement}/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P12.json`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, tanpa `delete_*`/`recordGovernanceDecision` `K6`, menjaga Dev `K10 = a`, PR Tier 2 tanpa push langsung ke `main` atau label `owner-approved`).
- **Agent capability and access:** Menulis kontrak, propagasi `auditMetadata` opsional internal pada domain services, `6` read + `15` write tool MCP, unit/integration test PG di worktree `.worktrees/wt-mcp-p12-task-readiness`, serta memverifikasi build, contracts, web unit, disposable PG full suite, clean migrations, dan quality/SDLC gates; UAT E4 nyata di Production menunggu merge PR Tier 2.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-12` (`6` read Task/Links/Readiness/Handoff) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpRead.test.ts`, `mcpP12Unit.test.ts`, PG `mcpP12TaskReadinessPostgresIntegration.test.ts` (`AUTH-013` non-Planner ditolak pada `parentTaskId`/`assigneeId`/Task asing & parity REST) | Accepted for E2+E3 |
| `REQ-12` (`15` write Task/Links/Readiness & `remind_po`) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpWrite.test.ts`, `mcpKpiDataUnit.test.ts`, `mcpP12Unit.test.ts`, PG `mcpP12TaskReadinessPostgresIntegration.test.ts` (CRUD, `complete_qa_review`, `update_comment`, `AUTH-016` relasi lintas WS, `K10 = a` Dev ditolak link, konsensus triage + resolve finding, cooldown `TOO_MANY_REQUESTS:`, arsip `CONFLICT:`, audit `via: 'mcp'` across `legacy` & `2026-07-28`) | Accepted for E2+E3 |
| `K4` `tools/list` (`61`/`50`/`40`/`58`/`3`) & `K6` exclusion | E2 + E3 / E2 + E3 | `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, `mcpP7ReadPostgresIntegration.test.ts`, & [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) | Accepted for E2+E3 |

- **Evidence outcomes:** Seluruh uji kontrak, unit, web, migrasi bersih, quality/SDLC gates, serta suite penuh integrasi PostgreSQL (`899 passed, 0 failed, 0 skipped` di `194 suites` pada `158` berkas uji `apps/api`) lulus pasca-rebase ke `origin/main @ d877e4f5` (dirinci pada Validation di bawah).
- **Change Impact Map:** `Cross-boundary (contracts + task/readiness/testManagement auditMetadata + MCP server + docs)` — zero perubahan perilaku REST/UI/DB schema.
- **Decision Snapshot:** Menambahkan parameter internal opsional `options?: { auditMetadata }` pada service domain yang sudah ada (serta logging `task.link_added`/`task.link_updated` khusus mutasi ber-`auditMetadata`) untuk menjaga satu sumber policy (`taskPolicy`, `taskLinkPolicy`, `featureReadinessPolicy`) tanpa menggandakan logika otorisasi di modul MCP.
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `UpdateTaskFieldsSchema`/`TaskListQueryFieldsSchema`, `taskService`, `taskLinkService`, `taskDiscussionService`, `taskAcceptanceCheckService`, `createTaskRelation`, `featureReadinessService`, `requirementFindingService`, `featureHandoffService`, `testManagementService.remindPo`, `assertWorkspaceActive`, `assertTaskReadable`, dan `buildMcpAuditMetadata`.
  - _Duplicate/overlap:_ Zero duplikasi aturan policy maupun tumpang tindih dengan 5 tool `QA-KPI-DATA` (`KD-P2`/`KD-P3`).
  - _Obsolete/unused code & documentation:_ Menyelaraskan jumlah tool per peran & jumlah total write tool di [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md), [contracts.md](../features/QLICKHUB-PRODUCT-MCP/contracts.md), [breakdown.md](../features/QLICKHUB-PRODUCT-MCP/breakdown.md), [testing.md](../features/QLICKHUB-PRODUCT-MCP/testing.md), [README.md](../features/QLICKHUB-PRODUCT-MCP/README.md), dan [TODO.md](../../TODO.md).
  - _Boundary & best practice:_ Field KPI/release/date-override `AI-021` & aksi `K6` (`delete_*`, `recordGovernanceDecision`) tidak terdaftar; `K10 = a` menjaga Developer tetap read-only pada Task Links; `listTasksMcp` mencegah eskalasi lintas-assignee untuk Developer/QA.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `AUTH-016`, `DOMAIN-005`, `DOMAIN-008`, `ADR-038`, `ADR-043`, `ADR-045`, `ADR-047`, `ADR-049`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `6` tool read (`list_tasks`, `get_acceptance_checks`, `list_task_links`, `get_feature_readiness`, `list_readiness_findings`, `get_feature_handoffs`) & `15` tool write (`create_task`, `create_subtask`, `update_task`, `move_task`, `complete_task`, `complete_qa_review`, `update_comment`, `create_task_relation`, `add_task_link`, `update_task_link`, `create_readiness_finding`, `clarify_readiness_finding`, `triage_readiness_finding`, `resolve_readiness_finding`, `remind_po`) pada `/mcp`; REST `/v1` kompatibel penuh.
- **Authorization impact:** Menjaga seluruh policy REST (`AUTH-013`, `AUTH-016`, `K10 = a`, `K6`, `support`-only terblokir, `TaskCreationPermissionModel` untuk QA `create_task`, author-only `update_comment`, QA-only `complete_qa_review`, Planner/QA-only `remind_po`) serta pagar `AI-021`.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `packages/contracts/src/{task.ts,mcpRead.ts,mcpRead.test.ts,mcpWrite.ts,mcpWrite.test.ts}` — ekstraksi schema Task, skema input/result `P12`, `MCP_P12_TOOL_VISIBILITY`, dan uji kontrak/pagar `AI-021`/`K6`.
- `apps/api/src/modules/{tasks,featureReadiness,testManagement}/**` — dukungan opsional internal `options?: { auditMetadata }` atomik pada mutasi Task CRUD, Links, Relations, Discussion comments, Readiness findings, dan `remindPo`.
- `apps/api/src/modules/mcp/{mcpReadService.ts,mcpReadToolRegistrations.ts,mcpWriteService.ts,mcpWriteToolRegistrations.ts,mcpServerFactory.ts}` — handler, guard `AUTH-013`/`K10=a`, registrasi `K4` untuk `21` tool `P12`, dan forwarding `TOO_MANY_REQUESTS:`.
- `apps/api/src/modules/mcp/__tests__/{mcpP12Unit.test.ts,mcpP12TaskReadinessPostgresIntegration.test.ts,mcpP1bToolsPostgresIntegration.test.ts,mcpP11BugReadWritePostgresIntegration.test.ts}` — unit & PostgreSQL integration tests serta assertion role counts.
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-12.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P12.json`, `docs/reports/QLICKHUB_MCP_P12_TASK_READINESS_2026-12-18.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan pembaruan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p12-task-readiness` (`feat/mcp-p12-task-readiness`, ter-rebase bersih di atas `origin/main` @ `d877e4f5`, `0` migrasi baru; `0` file kode/test berubah pasca laporan ini):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web`).
- `npm --prefix packages/contracts run test` — **`132 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk uji kontrak `mcpRead.test.ts` & `mcpWrite.test.ts`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 184 passed (184)`**, **`Tests 1095 passed (1095)`**.
- Suite khusus MCP pasca pembaruan `confirmation` pada deskripsi `15` tool write `P12` — **`82 passed, 0 failed, 0 skipped`** (`25 suites` pada PostgreSQL disposable `qa_management_test_mcp_all_*`).
- Suite penuh `apps/api` (`db:migrate --env test` & `node --test --test-concurrency=1` pada PostgreSQL lokal disposable bersih `qa_management_test_p12_6413`) — **`899 passed, 0 failed, 0 skipped`** (`194 suites` lintas `158` berkas uji, termasuk `mcpP12Unit.test.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP7ReadPostgresIntegration.test.ts`, `mcpP8bWritePostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `taskApiIntegration.test.ts`, `taskLinksIntegration.test.ts`, `taskRelationApiIntegration.test.ts`, `featureReadinessApiIntegration.test.ts`, `requirementFindingApiIntegration.test.ts`, dan `dataApiLockdownMigration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_188.`**
- `npm run validate` — lulus pasca-pembaruan dokumentasi final:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68` gap (`DS-R01=59`, `DS-R03=9`); `68 sudah di baseline, 0 baru, 2 sudah beres`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0` errors, `15` warning pra-eksisting di `apps/web`), & `typecheck` — lulus.
- `npm run quality:check -- --base origin/main` (`Quality gate (report) inspected 30 changed file(s)`), `npm run sdlc:check -- --base origin/main` (`SDLC check passed: runtime change authorized by docs/features/QLICKHUB-PRODUCT-MCP`), & `node scripts/checkTier.mjs --base origin/main` (`Tier 2`, `10` berkas `apps/api/src/modules/mcp/**` & `quality/**`) — diverifikasi ulang pada commit final sebelum push.

## Risks or follow-up

- Slice lanjutan Wave 2 `P13`–`P16` (`S4`–`S7`) akan diminta konfirmasi Approval Window per slice pasca review/merge `P12`; `QLICKHUB-PRODUCT-MCP` G5/G6 tetap menunggu UAT client E4 nyata di Production.

## Human decision summary

Slice `P12` (`S3`) menghadirkan `6` tool read & `15` tool write untuk Task/Subtask CRUD, Task links PO (`K10 = a`), Task relations (`AUTH-016`), comment edit, Readiness findings/triage consensus, dan `remind_po` via MCP tanpa migrasi DB dan tanpa melanggar `K6`/`AI-021`. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.

## TODO update

Memperbarui catatan progres `QLICKHUB-PRODUCT-MCP` pada `TODO.md` untuk mencatat status build/verifikasi E2+E3 `P12` (`S3`).
