# QLICKHUB_MCP_P11_BUG_READ_EDIT — Laporan Slice P11 (`S2`: Bug Read & Edit Pack)

## Task

`QLICKHUB-PRODUCT-MCP-P11`: implementasi Wave 2 Slice `P11` (`S2` — `6` tool read Bug & `1` tool mutasi `update_bug`), tanpa migrasi database baru (`0` migrasi), tanpa perubahan UI `apps/web` (`0` file), dan tetap terpisah dari 5 tool `QA-KPI-DATA` (`KD-P2`/`KD-P3`).

## Outcome

Seluruh peran aktif non-`support` (dengan batas `AUTH-013`, `QA-011`, `USER-TICKETS`, & `AI-021`) kini dapat membaca konteks Bug secara lengkap dan melakukan pembaruan teraudit lewat MCP:

1. **Kontrak & Pagar `AI-021` (`@qlick/contracts`):**
   - `packages/contracts/src/mcpRead.ts`: `McpBugScopeInputSchema`, `McpListMyBugsInputSchema`/`ResultSchema`, `McpListBugsInputSchema`/`ResultSchema`, `McpGetBug*`, `McpGetBugTriageOptions*`, `McpGetBugRetestHistory*`, dan `McpListBugActivity*`.
   - `packages/contracts/src/mcpWrite.ts`: `McpUpdateBugInputSchema`/`ResultSchema` (`.strict()`, wajib minimal 1 field, tanpa `environment` maupun field `MCP_AGENT_FORBIDDEN_INPUT_FIELDS`) dan `MCP_P11_TOOL_VISIBILITY` (`update_bug`: `c.isQa || c.isLeader || c.isDeveloper`), sehingga `MCP_WRITE_TOOL_VISIBILITY` berisi `23` aturan.
2. **Read Tools (`6` tool `readOnlyHint: true`):**
   - Shared non-`support`: `list_my_bugs`, `list_bugs` (mendukung filter `queue: 'assigned_work' | 'retest'`), `get_bug` (termasuk tiket `USER-TICKETS` bebas PII pelapor), `get_bug_retest_history`, `list_bug_activity`.
   - QA / Leader (`capabilities.isQa || capabilities.isLeader`): `get_bug_triage_options` (`QA-011`, tersembunyi untuk PO/Dev/Support).
3. **Write Tool (`update_bug`, `readOnlyHint: false`, `destructiveHint: false`):**
   - Mengecek `assertWorkspaceActive` (`409 CONFLICT:` pada Workspace arsip) lalu mendelegasikan ke `bugService.updateBug` dengan `options?: { auditMetadata }`, mempropagandakan `{ actorType: 'agent', via: 'mcp', clientId }` ke aktivitas `bug_assigned`, transisi status (`bug_work_started`, dll.), dan `bug_updated` dalam transaksi PostgreSQL yang sama.
   - Owner/Admin/QA dapat mengedit field Bug dan reassign sesuai `bugPolicy`; Developer ter-assign hanya boleh mengirim `status: 'in_progress'` dan `resolutionNotes`; PO dan role `support`-only tidak melihat `update_bug` (`-32602`).

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P11` (`S2`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-11](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-11.md)).
- **Work Readiness Assessment:** `6/16`, `Ready` (Kejelasan `0`, Lapisan `1`, Data/Migrasi `0`, Authorization `2`, Shared contract `1`, Ketersinggungan `1`, Validasi `1`, Eksternal `0` untuk E2 + E3 `P11`).
- **User plan approval:** Disetujui Owner melalui `pilih b` (`2026-12-17`) sebagai PR Tier 2 terpisah setelah G0–G3 Wave 2 Docs & `P10` (`S1`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/{bugs,mcp}/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P11.json`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, `0` sentuhan tool `QA-KPI-DATA` `KD-P2`/`KD-P3`, PR Tier 2 tanpa push ke `main` atau label `owner-approved`).
- **Agent capability and access:** Dapat membaca SSoT & service Bug/MCP, mengedit kontrak/service/registrasi/tests/docs di worktree `.worktrees/wt-mcp-p11-bug-read-edit`, serta menjalankan build, typecheck, unit/contracts, web tests, PostgreSQL integration tests, dan docs/quality/SDLC checks; UAT E4 nyata di Production menunggu merge PR Tier 2.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-11` (`6` tool read Bug) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpRead.test.ts`, `mcpP11BugReadWriteUnit.test.ts`, PG `mcpP11BugReadWritePostgresIntegration.test.ts` (`AUTH-013`, `USER-TICKETS` bebas PII, `queue`, `triage-options` QA/Owner vs Dev/PO, parity REST) | Accepted for E2+E3 |
| `REQ-11` (`update_bug` & `AI-021`) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpWrite.test.ts`, `mcpKpiDataUnit.test.ts`, `mcpP11BugReadWriteUnit.test.ts`, PG `mcpP11BugReadWritePostgresIntegration.test.ts` (Owner/QA edit+reassign, Dev `open -> in_progress` + `resolutionNotes`, arsip `CONFLICT`, audit atomik `via: 'mcp'` across `legacy` & `2026-07-28`) | Accepted for E2+E3 |
| `K4` `tools/list` (`41`/`30`/`28`/`43`/`3`) | E2 + E3 / E2 + E3 | `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP7ReadPostgresIntegration.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, & [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) | Accepted for E2+E3 |

- **Evidence outcomes:** Seluruh uji kontrak, unit, dan integrasi PostgreSQL (`P11`, `P1b`, `P7`, `bugApi`, `bugHubApi`) maupun full CI lokal dijalankan pasca-rebase ke `origin/main` (dirinci pada Validation di bawah).
- **Change Impact Map:** `Cross-boundary (contracts + bugs service audit option + MCP server + docs)` — memperbarui `mcpRead.ts`/`mcpWrite.ts` + tests, menambahkan parameter opsional `auditMetadata` pada `bugService.updateBug`, menambahkan `6` read handler & `1` write handler + registrasi `K4`, memperbarui test `P1b`/`P7`/`KpiData` + suite baru `P11`, serta dokumen Feature/Setup/TODO/manifest; perilaku REST, skema DB, dan UI `apps/web` tidak berubah.
- **Decision Snapshot:** Mendelegasikan penuh ke `bugService` untuk menjaga satu sumber policy (`bugPolicy.ts`, `AUTH-013`, `QA-011`, `USER-TICKETS`), sambil membuang field `environment` yang tidak didukung `updateBug` agar skema `.strict()` akurat. Rollback cukup revert PR Tier 2 (`0` migrasi).
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` & `e2e` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `bugService.*`, `requireActiveMember`, `assertWorkspaceActive`, `buildMcpAuditMetadata`, `parseOrBadRequest`, dan `MCP_AGENT_FORBIDDEN_INPUT_FIELDS`.
  - _Duplicate/overlap:_ Zero duplikasi aturan visibilitas Bug/triage/edit maupun tumpang tindih dengan `QA-KPI-DATA` (`KD-P2`/`KD-P3`).
  - _Obsolete/unused code & documentation:_ Menyelaraskan tabel [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) termasuk `update_test_case` QA yang sudah masuk `main` (`43` total QA).
  - _Boundary & best practice:_ Field `KPI`/release/delete/`K6` serta `environment` ditolak `.strict()`, `Dev` ter-assign tetap terkunci pada `status`/`resolutionNotes`, Workspace arsip ditolak `CONFLICT:`, dan semua `BugActivityModel` tercatat atomik dalam transaksi SQL.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `QA-011`, `QA-012`, `ADR-043`, `ADR-048`, `ADR-049`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `6` tool read (`list_my_bugs`, `list_bugs`, `get_bug`, `get_bug_triage_options`, `get_bug_retest_history`, `list_bug_activity`) & `1` tool write (`update_bug`) pada `/mcp`; API REST `/v1` tidak berubah kompatibilitasnya (`options` opsional internal pada `bugService.updateBug`).
- **Authorization impact:** Seluruh akses membaca/triage/edit tetap tunduk pada `bugPolicy.ts`, `AUTH-013`, `QA-011`, `USER-TICKETS` bebas PII, `K4` role filtering (`support`-only `0` tool P11, `PO` tanpa `get_bug_triage_options`/`update_bug`, `Dev` hanya `status`/`resolutionNotes` assigned), dan `AI-021`.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `packages/contracts/src/{mcpRead.ts,mcpRead.test.ts,mcpWrite.ts,mcpWrite.test.ts}` — skema input/result `P11`, `MCP_P11_TOOL_VISIBILITY`, dan uji kontrak/pagar `AI-021`.
- `apps/api/src/modules/bugs/bugService.ts` — dukungan opsional `options?: { auditMetadata }` atomik pada `updateBug`.
- `apps/api/src/modules/mcp/{mcpReadService.ts,mcpReadToolRegistrations.ts,mcpWriteService.ts,mcpWriteToolRegistrations.ts}` — handler & registrasi `K4` untuk `7` tool Bug `P11`.
- `apps/api/src/modules/mcp/__tests__/{mcpP11BugReadWriteUnit.test.ts,mcpP11BugReadWritePostgresIntegration.test.ts,mcpKpiDataUnit.test.ts,mcpP1bToolsPostgresIntegration.test.ts,mcpP7ReadPostgresIntegration.test.ts}` — unit & PostgreSQL integration tests.
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-11.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P11.json`, `docs/reports/QLICKHUB_MCP_P11_BUG_READ_EDIT_2026-12-17.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan pembaruan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p11-bug-read-edit` (`feat/mcp-p11-bug-read-edit`, baseline `origin/main` @ `5a4efe34`, `0` migrasi baru; `0` file kode/test berubah pasca laporan ini):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web`).
- `npm --prefix packages/contracts run test` — **`130 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk uji kontrak `mcpRead.test.ts` & `mcpWrite.test.ts`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 186 passed (186)`**, **`Tests 1098 passed (1098)`**.
- Suite penuh `apps/api` (`db:migrate --env test` & `node --test --test-concurrency=1` pada PostgreSQL lokal disposable bersih `qa_management_test_p11_23658`) — **`891 passed, 0 failed, 0 skipped`** (`191 suites`, termasuk `mcpP11BugReadWriteUnit.test.ts`, `mcpKpiDataUnit.test.ts`, `mcpP11BugReadWritePostgresIntegration.test.ts`, `mcpP1bToolsPostgresIntegration.test.ts`, `mcpP7ReadPostgresIntegration.test.ts`, `bugApiIntegration.test.ts`, `bugHubApiIntegration.test.ts`, dan `dataApiLockdownMigration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_30705.`**
- `npm run validate` — lulus:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68` gap (`DS-R01=59`, `DS-R03=9`); `68 sudah di baseline, 0 baru, 2 sudah beres`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0` errors, `15` warning pra-eksisting di `apps/web`), & `typecheck` — lulus.
- `npm run validate`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, & `node scripts/checkTier.mjs --base origin/main` — diverifikasi ulang pada commit final sebelum push (`Tier 2`, cakupan `23` berkas).

## Risks or follow-up

- Slice lanjutan Wave 2 `P12`–`P16` (`S3`–`S7`) akan diminta konfirmasi Approval Window per slice pasca review/merge `P10` & `P11`; `QLICKHUB-PRODUCT-MCP` G5/G6 tetap menunggu UAT client E4 nyata di Production.

## Human decision summary

Slice `P11` (`S2`) menghadirkan akses baca penuh dan pembaruan Bug teraudit via MCP (`6` read + `update_bug`) tanpa migrasi DB dan tanpa bertabrakan dengan `QA-KPI-DATA`. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (`P11` `S2` siap PR Tier 2 di `feat/mcp-p11-bug-read-edit`).
