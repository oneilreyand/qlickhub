# QLICKHUB-PRODUCT-MCP — Data, API, Shared Contracts

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-001, DATA-002, DATA-006, DOMAIN-002, DOMAIN-003, DOMAIN-004, AUTH-011, FLOW-007, AI-013

## Implementasi yang dapat dipakai ulang

Kontrak kanonis: [featureSpec.ts](../../../packages/contracts/src/featureSpec.ts).
Service: [featureSpecService.ts](../../../apps/api/src/modules/featureSpecs/featureSpecService.ts).
Policy: [featureSpecPolicy.ts](../../../apps/api/src/policies/featureSpecPolicy.ts).
REST sekarang memakai /v1/workspaces/:workspaceId/feature-specs serta save section dan Apply.
Lihat [kontrak Feature sumber](../SIMPLE-UI-DELIVERY-FLOW/contracts.md).

Create saat ini langsung membuat root Task + Spec; preview v1 tidak boleh memanggil create.
Optimistic version melindungi revisi Spec tersimpan. Publish baru belum memiliki versi server:
gunakan digest payload + idempotency key; jangan mengklaim version check berlaku pada record
yang belum ada. Apply saat ini hanya idempoten untuk Spec yang sama.

## Katalog tool usulan v1–v3

Nama/skema masih usulan; kontrak executable ditempatkan di packages/contracts saat Build. Setiap tool
memanggil service/policy yang sama dengan REST; tool tidak membuat aturan bisnis paralel. Path
endpoint relatif terhadap `/v1/workspaces/:workspaceId` kecuali diawali `/v1`. Baseline pemetaan:
`origin/main` @ `e710d525`.

### Bersama (semua role)

| Tool                                    | Sifat | Rilis    | Endpoint / service                                                         |
| --------------------------------------- | ----- | -------- | -------------------------------------------------------------------------- |
| get_my_profile                          | Read  | v1       | Identitas dari credential tervalidasi; bukan userId dari agent             |
| list_my_workspaces                      | Read  | v1       | Workspace dari membership aktif                                            |
| get_my_work_queue                       | Read  | v1 (P1b) | `workQueueService.getRoleAwareQueue` (role planner/developer/qa)           |
| get_my_work_report                      | Read  | v2       | `GET /v1/me/work-report` (lintas Workspace, milik user sendiri)            |
| get_feature, list_subtasks, get_subtask | Read  | v2       | `GET /tasks/:taskId`, `GET /tasks/:taskId/subtasks` + ADR-043              |
| get_task_activity, list_task_relations  | Read  | v2       | `GET /tasks/:taskId/activity`, `/relations` (requireTaskReadAccess)        |
| get_requirements_with_ac                | Read  | v2       | `GET /tasks/:taskId/requirements`, `/requirements/:id/acceptance-criteria` |
| list_comments                           | Read  | v2       | `GET /tasks/:taskId/comments`                                              |
| add_comment                             | Write | v3       | `POST /tasks/:taskId/comments`                                             |
| list_blockers                           | Read  | v2       | `GET /tasks/:taskId/blockers` (ADR-045)                                    |
| open_blocker, resolve_blocker           | Write | v3       | `POST /tasks/:taskId/blockers`, `/blockers/:id/resolve`                    |

### Owner / Admin / PO (Planner)

| Tool                              | Sifat       | Rilis    | Endpoint / service                                                                                                                                 |
| --------------------------------- | ----------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| list_my_planner_workspaces        | Read        | v1 (P1b) | Workspace aktif non-arsip dengan membership `owner`/`admin`/`po` (`workspaceService.getUserWorkspaces`, `K4`)                                      |
| list_feature_folders              | Read        | v1 (P2)  | Folder aktif 2-level (`folderService.getFolderTree` + `requirePlannerMember`)                                                                      |
| get_feature_spec                  | Read        | v1 (P2)  | `featureSpecService.getById` + `requirePlannerMember` (terbatas 5 versi terbaru)                                                                   |
| find_available_assignees          | Read        | v1 (P6)  | Member aktif cocok via `memberSupportsDeliveryArea` + `capacityService.getTeamCapacityTimeline`; tanpa poin/cuti (`K9 = a`), redaksi `AUTH-011`    |
| check_assignment_conflict         | Read        | v1 (P6)  | Cek member aktif non-`support` + `capacityService.previewAssignmentConflict` (`POST /capacity/assignment-preview`, `FLOW-007`, redaksi `AUTH-011`) |
| preview_groomed_feature           | Read domain | v1 (P2)  | Validasi field wajib/jadwal + cek folder/arsip/anggota + bentrok `assigned` (`AUTH-011`); `readOnly: true`                                         |
| publish_feature                   | Write       | v1 (P3)  | `featureSpecService.publishFromGroomed` + idempotency key + audit `actor=agent, via=mcp` (`ADR-036`)                                               |
| release_subtask, reassign_subtask | Write       | v3       | `POST /tasks/:taskId/release`, `/reassign` (ADR-038)                                                                                               |

### Developer

| Tool                     | Sifat | Rilis | Endpoint / service                                                                                     |
| ------------------------ | ----- | ----- | ------------------------------------------------------------------------------------------------------ |
| get_developer_readiness  | Read  | v2    | `GET /tasks/:taskId/developer-readiness`                                                               |
| claim_subtask            | Write | v3    | `POST /tasks/:taskId/claim` (spesialisasi cocok, 409 bila sudah di-claim)                              |
| update_subtask_status    | Write | v3    | `PATCH /tasks/:taskId/status`; transisi Dev: todo→in_progress→in_review, changes_requested→in_progress |
| mark_acceptance_check    | Write | v3    | `PUT /tasks/:taskId/acceptance-checks/:criterionId` (hanya penanggung jawab subtask)                   |
| submit_readiness_review  | Write | v3    | `POST /features/:featureTaskId/readiness/reviews`                                                      |
| record_bug_resolution    | Write | v3    | `POST /bugs/:bugId/resolution-events` (Bug yang di-assign ke Developer)                                |
| add_bug_evidence_link    | Write | v3    | `POST /bugs/:bugId/evidence-links` (triage: Owner/Admin/QA; resolusi Dev via `record_bug_resolution`)  |
| create_bug (dev_finding) | Write | v3    | `POST /bugs` (`source: 'dev_finding'`, tersimpan `needs_triage` + `AUTH-013`, BUG-SOURCES / ADR-048)   |

### QA

| Tool                                              | Sifat | Rilis | Endpoint / service                                                                             |
| ------------------------------------------------- | ----- | ----- | ---------------------------------------------------------------------------------------------- |
| get_qa_workflow_summary                           | Read  | v2    | `GET /tasks/:taskId/qa-workflow-summary`                                                       |
| list_test_cases, get_test_case, list_test_runs    | Read  | v2    | `GET /test-cases`, `/test-cases/:id`, `/test-cases/:id/runs`                                   |
| get_task_test_executions, list_test_case_versions | Read  | P8b   | `GET /tasks/:taskId/test-executions`, `GET /test-cases/:id/versions` (`testCaseVersionId`)     |
| create_qa_test_cycle                              | Write | v3    | `POST /qa-test-cycles` (membuat cycle aktif QA + `ensureAutoBaseline` bila perlu)              |
| create_test_case                                  | Write | v3    | `POST /test-cases` (`draft`, atau `active` langsung dengan `qaSubtaskId`)                      |
| start_test_run, record_test_result                | Write | v3    | `POST /test-cases/:id/runs`, `/runs/:runId/results` (menyegel Evidence Manifest + auto retest) |
| add_test_evidence_link                            | Write | v3    | `POST /test-cases/:id/runs/:runId/evidence-links` (suplemen manifest append-only + `reason`)   |
| update_subtask_status                             | Write | v3    | `PATCH /tasks/:taskId/status` (aturan QA executor/reviewer)                                    |
| create_bug, triage_bug                            | Write | v3    | `POST /bugs`, `POST /bugs/:id/triage` (Owner/Admin/QA + `dev_finding` oleh Dev)                |
| start_bug_retest_run, record_bug_retest           | Write | v3    | `POST /bugs/:id/retest-runs`, `POST /bugs/:id/retest-attempts`                                 |
| reopen_bug                                        | Write | v3    | `POST /bugs/:id/reopen` (Owner/Admin/QA untuk Bug `verified`)                                  |
| submit_readiness_review                           | Write | v3    | `POST /features/:featureTaskId/readiness/reviews`                                              |

### Leader (Owner / Admin)

| Tool                                                       | Sifat | Rilis | Endpoint / service                                           |
| ---------------------------------------------------------- | ----- | ----- | ------------------------------------------------------------ |
| get_leader_pipeline                                        | Read  | v2    | `GET /v1/leader/pipeline` (termasuk beban poin vs kapasitas) |
| get_leader_timeline, get_leader_quality, get_leader_digest | Read  | v2    | `GET /v1/leader/timeline`, `/quality`, `/digest`             |

### Tidak pernah lewat MCP (K6)

QA sign-off dan pembatalannya, keputusan rilis, governance decision dan status finding, baseline
readiness, delete apa pun (task, test case, comment, relation, time off), pengelolaan anggota/role,
kapasitas orang lain, dan deployment. Endpoint tersebut tetap hanya di UI.

### Instruksi per role (`K8`, `P9`)

Server menyediakan **`4` MCP prompts per role** terfilter `K4` (`MCP_PROMPT_VISIBILITY` di [mcpPrompts.ts](../../../packages/contracts/src/mcpPrompts.ts), didaftarkan di [mcpPromptRegistrations.ts](../../../apps/api/src/modules/mcp/mcpPromptRegistrations.ts)) sebagai satu sumber instruksi bagi client, menautkan SSoT tanpa menyalin prose kebijakan serta menegaskan pagar `UNTRUSTED DATA` / konfirmasi `K3 = a` / batas `K6`:

| Prompt              | Role `K4`     | Argumen opsional               | Cakupan panduan SSoT & tool                                                                                                                                                                                                 |
| ------------------- | ------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planner_grooming`  | `isPlanner`   | `workspaceId?`, `featureGoal?` | `list_my_planner_workspaces`, `list_feature_folders`, `find_available_assignees`, `check_assignment_conflict`, `preview_groomed_feature`, `publish_feature`, `release_subtask`, `reassign_subtask`                          |
| `developer_subtask` | `isDeveloper` | `workspaceId?`, `taskId?`      | Read `v2` (`ADR-043`) + write `v3` (`claim_subtask`, `update_subtask_status`, `mark_acceptance_check`, blocker, `add_comment` PR `K10 = a`, `submit_readiness_review`, `record_bug_resolution`, `create_bug` `dev_finding`) |
| `qa_verification`   | `isQa`        | `workspaceId?`, `taskId?`      | Read `v2` + prasyarat `P8b` (`get_task_test_executions`, `list_test_case_versions`) + write siklus QA/Evidence/Bug/Retest/Reopen (`P8b`)                                                                                    |
| `leader_overview`   | `isLeader`    | `workspaceId?`                 | Read-only `list_my_workspaces`, `get_leader_pipeline`, `timeline`, `quality`, `digest` (tanpa ranking individu)                                                                                                             |

## Persistensi, relasi, retry

Publish harus membungkus root, Spec/version, Brief, Requirement/AC, Subtask, link, activity, dan
receipt idempotensi dalam satu transaksi PostgreSQL. Reuse primitive service/policy; ORM hanya
di backend. Unique constraint menegakkan key + pemilik/scope yang dipilih; detail scope/retention
key diselesaikan pada G2. Concurrent retry dan failure setelah commit tetapi sebelum respons
harus dapat mengambil receipt yang sama.

OAuth grants/token metadata kemungkinan memerlukan persistence additive, tergantung provider.
FK user, pencabutan akses, expiry, hash/enkripsi secret, ownership, indexes, lifecycle delete, dan
cardinality harus ditentukan sebelum migration. Agent/client identity tidak boleh diambil dari
payload tanpa verifikasi. Tidak ada tabel Feature baru.

## Error dan operasi

401 token invalid; 403 tidak berwenang; 400 invalid dengan field paths; 409 key/payload konflik
atau versi stale pada resource tersimpan; 429 rate limit; failure sementara → error tersanitasi.
Pemetaan ke MCP result/error harus diuji dan tidak menyatakan mutasi sukses saat transaksi gagal.
Endpoint target: HTTPS Streamable HTTP `/mcp`; OAuth 2.1 Authorization Server berjalan pada `/oauth`
(`MCP_OAUTH_ENABLED=true`, default `false` sebelum migrasi Production & secret siap).

## Endpoint OAuth 2.1 (`P1a`)

Di-mount pada root Express API (`apps/api/src/modules/mcp/mcpOAuthRoutes.ts`) sebelum middleware
`express.json` dan `enforceTrustedOrigin` (protected oleh token anti-CSRF HMAC, pemeriksaan
`Origin`, `Referrer-Policy: same-origin`, dan rate limiter PostgreSQL terdistribusi). Semua
persisted grant/session/token disimpan di `mcp_oauth_store` (`ENABLE ROW LEVEL SECURITY` sesuai
`DATA-007`, ID token di-hash SHA-256 tanpa `jti` mentah di `payload`, serta pembersihan
`expires_at` kedaluwarsa):

- `GET /.well-known/oauth-authorization-server/oauth` — metadata discovery OAuth 2.1 / RFC 8414
  (`S256` PKCE, `client_id_metadata_document_supported`, `registration_endpoint`, `revocation_endpoint`).
- `GET /oauth/interaction/:uid` — halaman login / continue-as / consent anti-spoofing (`client_id`,
  sumber CIMD vs unverified DCR, `redirect_uri`, `scope`, token `_csrf`).
- `POST /oauth/interaction/:uid/login` — verifikasi email/password user Qlick Hub (tanpa
  `sessionManager.createSession`).
- `POST /oauth/interaction/:uid/continue` — lanjut memakai sesi browser Qlick Hub yang aktif.
- `POST /oauth/interaction/:uid/confirm` — konfirmasi grant consent & scope.
- `POST /oauth/interaction/:uid/abort` — pembatalan interaksi (`access_denied`).
- Sub-router OIDC `provider.callback()` di `/oauth` (`/oauth/reg`, `/oauth/auth`, `/oauth/token`,
  `/oauth/token/revocation`, `/oauth/jwks`, `/oauth/.well-known/openid-configuration`).

## Endpoint MCP & Metadata Protected Resource (`P1b`)

Di-mount pada root Express API (`apps/api/src/modules/mcp/mcpRoutes.ts`) sebelum middleware
`enforceTrustedOrigin` dan dilindungi oleh rate limiter PostgreSQL terdistribusi `mcpApiRateLimiter`,
verifikasi bearer token OAuth 2.1 (`verifyBearerToken` dengan audience `MCP_OAUTH_RESOURCE_URL` & scope
wajib `mcp`), serta passthrough (`404`) bila `MCP_OAUTH_ENABLED=false`:

- `GET /.well-known/oauth-protected-resource/mcp` dan `GET /.well-known/oauth-protected-resource` —
  metadata Protected Resource RFC 9728 (`resource`, `authorization_servers`, `scopes_supported: ["mcp"]`,
  `bearer_methods_supported: ["header"]`, `resource_name: "Qlick Hub"`). Proxy Vercel juga mengekspos
  prefix `/.well-known/oauth-protected-resource/:path*`.
- `ALL /mcp` (`POST /mcp`, `GET /mcp`, `DELETE /mcp`) — Resource Server Streamable HTTP stateless
  (`@modelcontextprotocol/server` + `@modelcontextprotocol/node`) mendukung negosiasi protokol 2025
  (`legacy: 'stateless'`) maupun `2026-07-28`; mendaftarkan `get_my_profile`, `list_my_workspaces`,
  `get_my_work_queue`, dan (terfilter `K4` untuk role `owner`/`admin`/`po` aktif non-arsip)
  `list_my_planner_workspaces`, serta pada `P2`: `list_feature_folders`, `get_feature_spec`, dan
  `preview_groomed_feature` (menggunakan kontrak kanonis [mcpGrooming.ts](../../../packages/contracts/src/mcpGrooming.ts)
  dan service read-only [mcpGroomingService.ts](../../../apps/api/src/modules/mcp/mcpGroomingService.ts)
  tanpa membuat catatan domain), serta pada `P3`: `publish_feature` (`McpPublishFeatureInputSchema` /
  `McpPublishFeatureResultSchema` -> `featureSpecService.publishFromGroomed` memakai ulang
  `buildReviewedDraftContents`, `createTaskInTransaction`, `persistReviewedDraftInTransaction`,
  `FeatureSpecModel.applyFingerprint` untuk idempotency scope `(workspaceId, actorId, idempotencyKey)`,
  `FeatureSpecVersionModel.snapshot.publishPayloadDigest` untuk deteksi konflik payload, dan audit
  `actorType: 'agent', via: 'mcp'`; `0` migrasi database baru), serta pada `P6`: `find_available_assignees`
  (`McpFindAvailableAssigneesInputSchema`/`ResultSchema` menyaring role `dev`/`qa` + `memberSupportsDeliveryArea`
  serta menyembunyikan ID/Workspace bentrok lintas Workspace `AUTH-011` dan bebas poin/cuti `K9 = a`) dan
  `check_assignment_conflict` (`McpCheckAssignmentConflictInputSchema`/`ResultSchema` memverifikasi
  member aktif non-`support` lalu memanggil `capacityService.previewAssignmentConflict`; `0` migrasi), serta pada `P7`
  (`v2` read-only, `0` migrasi): kontrak kanonis [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), validasi bersama
  [mcpValidation.ts](../../../apps/api/src/modules/mcp/mcpValidation.ts), service [mcpReadService.ts](../../../apps/api/src/modules/mcp/mcpReadService.ts),
  dan registrasi terfilter `K4` [mcpReadToolRegistrations.ts](../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts)
  untuk 18 tool read-only (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`):
  9 tool Shared (`owner`/`admin`/`po`/`dev`/`qa` aktif non-`support`: `get_my_work_report`, `get_feature`, `list_subtasks`,
  `get_subtask`, `get_task_activity`, `list_task_relations`, `get_requirements_with_ac`, `list_comments`, `list_blockers` dengan guard
  `assertTaskReadable` `ADR-043` + redaksi `AUTH-011`), 1 tool Developer (`dev`: `get_developer_readiness`), 4 tool QA
  (`qa`: `get_qa_workflow_summary`, `list_test_cases`, `get_test_case`, `list_test_runs`), serta 4 tool Leader
  (`owner`/`admin` Workspace non-arsip dengan guard `requireLeaderScope` fail-closed `FORBIDDEN:`: `get_leader_pipeline`,
  `get_leader_timeline`, `get_leader_quality`, `get_leader_digest`), serta pada `P8a`
  (`v3` write Shared, Planner assignment, & Developer + hardening `get_my_work_queue` arsip, `0` migrasi):
  kontrak kanonis [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts) + `MCP_P8A_TOOL_VISIBILITY`,
  guard bersama [mcpGuards.ts](../../../apps/api/src/modules/mcp/mcpGuards.ts) (`assertWorkspaceActive`
  menolak `CONFLICT:` pada Workspace arsip, `assertTaskReadable`, dan `buildMcpAuditMetadata`),
  service [mcpWriteService.ts](../../../apps/api/src/modules/mcp/mcpWriteService.ts), serta registrasi
  terfilter `K4` [mcpWriteToolRegistrations.ts](../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts)
  untuk `11` tool mutasi (`readOnlyHint: false`, `destructiveHint: false`, audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`):
  `add_comment`, `open_blocker`, `resolve_blocker`, `update_subtask_status`, `release_subtask`,
  `reassign_subtask`, `claim_subtask`, `submit_readiness_review`, `mark_acceptance_check`,
  `record_bug_resolution`, dan `add_bug_evidence_link` (`triage` oleh `owner`/`admin`/`qa`, sementara
  evidence resolusi Dev melewati `record_bug_resolution.evidenceLinks`), serta pada `P8b`
  (`v3` write QA & Bug lifecycle + `2` read prasyarat QA, `0` migrasi): menambah `get_task_test_executions` dan
  `list_test_case_versions` di [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts) (`capabilities.isQa`), serta
  `10` tool mutasi (`readOnlyHint: false`, `destructiveHint: false`, audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`
  di `test_case_activity` dan `bug_activities`) di `MCP_P8B_TOOL_VISIBILITY` ([mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts)):
  `create_qa_test_cycle`, `create_test_case`, `start_test_run`, `record_test_result`, `add_test_evidence_link`,
  `create_bug` (`owner`/`admin`/`qa`, plus `dev` khusus `source: 'dev_finding'`), `triage_bug`, `start_bug_retest_run`,
  `record_bug_retest`, dan `reopen_bug`, serta pada `P9` (`K8 = A`, `0` migrasi): kontrak
  [mcpPrompts.ts](../../../packages/contracts/src/mcpPrompts.ts), registrasi `4` MCP prompts terfilter `K4` di
  [mcpPromptRegistrations.ts](../../../apps/api/src/modules/mcp/mcpPromptRegistrations.ts), dan deklarasi
  `capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }` di
  [mcpServerFactory.ts](../../../apps/api/src/modules/mcp/mcpServerFactory.ts).

## Katalog Usulan Wave 2 (`P10`–`P16` / `S1`–`S7` — Target Build)

Kontrak executable Wave 2 ditambahkan bertahap per phase ke `packages/contracts/src/`. Setiap mutasi memakai `{ actorType: 'agent', via: 'mcp', clientId }` dan tunduk pada `AI-021` (`MCP_AGENT_FORBIDDEN_INPUT_FIELDS`) serta larangan `K6`:

- **`P10` (`S1` — Multi-Akun & Grant OAuth):**
  - Interaksi `POST /oauth/interaction/:uid/switch` + aksi _"Masuk dengan akun lain"_ pada `continueAsPage`/`consentPage` ([mcpInteractionViews.ts](../../../apps/api/src/modules/mcp/mcpInteractionViews.ts), [mcpOAuthRoutes.ts](../../../apps/api/src/modules/mcp/mcpOAuthRoutes.ts)) beserta `expiresWithSession: false` pada [mcpAuthServer.ts](../../../apps/api/src/modules/mcp/mcpAuthServer.ts) agar token `mcp` akun sebelumnya tidak ikut mati saat OIDC browser session diganti atau habis 10 menit.
  - Kelola & cabut grant OAuth milik akun terautentikasi via `GET /oauth/grants` dan `POST /oauth/grants/revoke` (`McpOidcPostgresAdapter.listGrantsByAccount`, `revokeAccountGrant`) di `mcp_oauth_store` tanpa menyentuh `mcp_spike_oidc_store` atau web `AuthSessionModel`.
- **`P11` (`S2` — Bug Read & Edit Pack, `0` migrasi):**
  - Read (`McpListMyBugs*`, `McpListBugs*`, `McpGetBug*`, `McpGetBugTriageOptions*`, `McpGetBugRetestHistory*`, `McpListBugActivity*` di [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts)): `list_my_bugs` (`GET /v1/me/bugs`), `list_bugs` (`GET /bugs`, termasuk queue `assigned_work`/`retest`), `get_bug` (`GET /bugs/:bugId`, memelihara redaksi PII `USER-TICKETS`), `get_bug_triage_options` (`QA`/`Owner`/`Admin` via `BUG_TRIAGE_READ_TOOLS`), `get_bug_retest_history` (`GET /bugs/:bugId/retest-history`), dan `list_bug_activity` (`GET /bugs/:bugId/activity`).
  - Write (`McpUpdateBug*` & `MCP_P11_TOOL_VISIBILITY` di [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts)): `update_bug` (`PATCH /bugs/:bugId` via `bugService.updateBug` dengan `assertWorkspaceActive` & audit `{ actorType: 'agent', via: 'mcp', clientId }`; `owner`/`admin`/`qa` penuh, `dev` ter-assign hanya `status` & `resolutionNotes`, `AI-021` ketat tanpa `environment` maupun field KPI/release).
- **`P12` (`S3` — Task, Links & Readiness, `0` migrasi):**
  - Read (`6` tool `readOnlyHint: true` di `SHARED_READ_TOOLS` dalam [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), menegakkan `ADR-043` / `AUTH-013`): `list_tasks` (`GET /tasks`, validasi eksplisit non-Planner pada `parentTaskId`/`assigneeId`), `get_acceptance_checks` (`GET /tasks/:taskId/acceptance-checks`), `list_task_links` (`GET /tasks/:taskId/links`), `get_feature_readiness` (`GET /features/:featureTaskId/readiness`), `list_readiness_findings` (`GET /features/:featureTaskId/readiness/findings`), `get_feature_handoffs` (`GET /features/:featureTaskId/handoffs`).
  - Write (`15` tool `readOnlyHint: false` pada `MCP_P12_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), tanpa delete/`recordGovernanceDecision` `K6` & bebas field terlarang `AI-021`, dengan audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`): `create_task`, `create_subtask` (`Planner`), `update_task`, `move_task` (`Planner`), `complete_task`, `complete_qa_review` (`QA`), `update_comment` (`authorId`), `create_task_relation` (`Planner` & `AUTH-016`), `add_task_link`/`update_task_link` (`Planner` saja, menjaga Developer `K10 = a`), `create_readiness_finding`, `clarify_readiness_finding`, `triage_readiness_finding`, `resolve_readiness_finding` (`Planner`), serta `remind_po` (`Owner`/`Admin`/`PO`/`QA`, meneruskan `TOO_MANY_REQUESTS:` cooldown 24 jam).
- **`P13a` (`S4a` — Folders, Feature Specs [non-Gemini], & Requirements/AC, `0` migrasi):**
  - Read (`5` tool `readOnlyHint: true` pada `SHARED_READ_TOOLS` dalam [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), menolak role `support`): `list_feature_specs` (`GET /feature-specs`), `list_spec_questions` (`GET /feature-specs/:specId/questions`), `list_requirements` (`GET /requirements`), `get_requirement` (`GET /requirements/:reqId`), dan `list_acceptance_criteria` (`GET /requirements/:reqId/acceptance-criteria`).
  - Write (`13` tool `readOnlyHint: false`, Planner-only pada `MCP_P13A_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), tanpa `'delete'`/`confirmation` `K6` & bebas field `AI-021`, dengan audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`): Folders (`create_folder`, `update_folder`, `move_folder`, `archive_folder` via `archivedAt`), Feature Specs (`create_feature_spec`, `update_feature_spec_section` dengan optimistic lock `version`, `answer_spec_question`, `apply_feature_spec` dengan `idempotencyKey`), serta Requirements & AC (`create_requirement`, `update_requirement`, `create_acceptance_criterion`, `update_acceptance_criterion`, `bulk_correct_task_requirements` terbatas `'unlink' | 'deprecate'`).
- **`P13b` (`S4b` — Product Brief, QA Docs, & Traceability, `0` migrasi):**
  - Read (`6` tool `readOnlyHint: true` pada `SHARED_READ_TOOLS` dalam [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), menolak `support` serta menegakkan `AUTH-013`/`ADR-043` via `assertTaskReadable` pada endpoint Task): `get_product_brief` (`GET /tasks/:taskId/product-brief`), `list_qa_documents` (`GET /documents`), `get_qa_document` (`GET /documents/:documentId`), `get_workspace_traceability` (`GET /traceability`), `get_delivery_trace` (`GET /tasks/:taskId/delivery-trace`), dan `list_requirement_test_cases` (`GET /requirements/:requirementId/test-cases`).
  - Write (`3` tool `readOnlyHint: false`, `destructiveHint: false`, tanpa `'delete'` `K6` & bebas field `AI-021`, terfilter `MCP_P13B_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts)): `update_product_brief` (`Planner`, `PUT /tasks/:taskId/product-brief` dengan audit `{ actorType: 'agent', via: 'mcp', clientId }` di `TaskActivityModel`), `create_qa_document` & `add_qa_document_version` (`Owner`/`Admin`/`QA`, `assertCanCreateQaDocument`, mengecualikan `product_brief`). `create_requirement_test_case` & `update_requirement_test_case` dihapus 2026-12-23 ([SINGLE-TEST-CASE-SOURCE](../SINGLE-TEST-CASE-SOURCE/README.md)); QA memakai `create_test_case`. Generator Gemini `generate_spec_*` tetap dikecualikan (`K11 = Opsi 1`).
- **`P14` (`S5` — QA Test Management Lanjutan, `0` migrasi):**
  - Read (`4` tool `readOnlyHint: true` khusus `qa` pada `QA_READ_TOOLS` dalam [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts) + pagar `membership.role === 'qa'`): `list_qa_test_cycles` (`GET /qa-test-cycles`, plus `assertTaskReadable` `ADR-043`), `get_test_case_version_ac` (`GET /test-cases/:testCaseId/versions/:testCaseVersionId/acceptance-criteria`), `get_test_case_activity` (`GET /test-cases/:testCaseId/activity`), dan `validate_test_scope` (`POST /test-cases/validate-scope`, dry-run baca tanpa mutasi DB).
  - Write (`1` tool `readOnlyHint: false`, `destructiveHint: false`, QA-only pada `MCP_P14_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), tanpa `'deleteTestCase'` `K6`, import Sheet/CSV, maupun `qrisSandbox`, serta bebas field `AI-021`): `update_test_case_version_ac` (`PUT /test-cases/:testCaseId/versions/:testCaseVersionId/acceptance-criteria` melalui `testManagementService.replaceTestCaseVersionAcceptanceCriteria`, draft-only `409 CONFLICT:`, item array `.strict()`, dan audit `{ actorType: 'agent', via: 'mcp', clientId }` di `TestCaseActivityModel.metadata`).
- **`P15` (`S6` — Leader Hub Lengkap, Kalender, Kapasitas Saya, Notifikasi & Metadata Lampiran, `0` migrasi):**
  - Read Leader (`6` tool `readOnlyHint: true` pada `LEADER_READ_TOOLS` dalam [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), `c.isLeader` + `requireLeaderScope` + `AUTH-011` fail-closed): `get_leader_flow` (`GET /leader/flow`), `get_leader_quality_board` (`GET /leader/quality-board`), `get_leader_workload` (`GET /leader/workload`), `get_leader_blockers` (`GET /leader/blockers`), `get_leader_feature` (`GET /leader/features/:featureId`), dan `get_leader_team_report` (`GET /leader/team-report`).
  - Read Shared non-`support` (`8` tool `readOnlyHint: true` pada `SHARED_READ_TOOLS` dengan `assertNonSupportWorkspaceMember` / `assertHasNonSupportActiveMembership`): `get_effort_baseline` (`GET /workspaces/:workspaceId/effort-baseline`), `get_workspace` (`GET /workspaces/:workspaceId`), `list_workspace_activities` (`GET /workspaces/:workspaceId/activities`), `get_qa_assurance_rollout` (`GET /workspaces/:workspaceId/qa-assurance-rollout`), `get_work_calendar` (`GET /workspaces/:workspaceId/calendar`), `list_task_attachments` (`GET /workspaces/:workspaceId/tasks/:taskId/attachments` + `assertTaskReadable` `ADR-043`, metadata saja tanpa binary upload/download), `get_my_capacity` (`GET /me/capacity`), dan `list_notifications` (`GET /notifications`).
  - Write Pribadi (`4` tool `readOnlyHint: false`, `destructiveHint: false`, `c.hasNonSupportActiveMembership` pada `MCP_P15_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), tanpa `userId` `K9 = a`, tanpa `reason`, tanpa delete `K6`, & bebas field `AI-021`): `update_my_capacity` (`PUT /me/capacity`), `add_my_time_off` (`POST /me/time-off`), `mark_notification_read` (`PATCH /notifications/:id/read`), dan `mark_all_notifications_read` (`POST /notifications/read-all`, dengan `assertWorkspaceActive` bila `workspaceId` diberikan).
- **`P16` (`S7` — Tiket User / Support, `0` migrasi):**
  - Read (`2` tool `readOnlyHint: true` dalam `TICKET_READ_TOOLS` pada [mcpRead.ts](../../../packages/contracts/src/mcpRead.ts), `canReadSupportTickets`: `owner`/`admin`/`qa`/`support`, menolak Dev/PO `ADR-049`): `list_tickets` (`GET /workspaces/:workspaceId/tickets`) dan `get_ticket` (`GET /workspaces/:workspaceId/tickets/:number`).
  - Write (`5` tool `readOnlyHint: false`, `destructiveHint: false`, `MCP_P16_TOOL_VISIBILITY` dalam [mcpWrite.ts](../../../packages/contracts/src/mcpWrite.ts), audit atomik `{ actorType: 'agent', via: 'mcp', clientId }` pada `ticket_events.payload_json` dan `bug_activities.metadata_json`): `create_ticket` (**Opsi 1**: `reportedAt` opsional dipetakan ke `receivedAt`, tanpa menyentuh daftar `AI-021`), `update_ticket_status`, dan `add_ticket_note` (`canReadSupportTickets`, `assertWorkspaceActive` dengan `{ allowSupport: true, allowedRoles }`), serta `convert_ticket_to_bug` dan `link_ticket_bug` (`canLinkTicketBugs`: `owner`/`admin`/`qa` saja).

Catatan irisan: `update_bug_kpi_fields`, `mark_prd_received`, dan `mark_prd_reviewed` diimplementasikan di [QA-KPI-DATA](../QA-KPI-DATA/breakdown.md) `KD-P2` (merged `PR #274`, `69` aturan write). `list_releases` dan `get_release` (read-only non-`support`) diimplementasikan di `KD-P3` (Owner `118`, QA `102`, PO `91`, Dev `65`, `support`-only `8`; tanpa tool tulis Rilis & `AI-021` utuh). Setelah SINGLE-TEST-CASE-SOURCE: Owner `116`, QA `100`, PO `89`.
