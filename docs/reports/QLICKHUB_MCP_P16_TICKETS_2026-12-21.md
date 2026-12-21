# QLICKHUB_MCP_P16_TICKETS — Laporan Slice P16 (`S7`: Tiket User / Support)

## Task

`QLICKHUB-PRODUCT-MCP-P16`: implementasi Wave 2 Slice `P16` (`S7` — `2` tool read-only & `5` tool write untuk modul `USER-TICKETS` di atas `origin/main` @ `1dde9675`, rebased bersih dari `2a1effa2`), mengikuti **Opsi 1** (`reportedAt` opsional dipetakan ke `receivedAt` agar `MCP_AGENT_FORBIDDEN_INPUT_FIELDS` `AI-021` tetap utuh 100%, `0` migrasi database, `0` perubahan UI `apps/web`).

## Outcome

Owner/Admin, QA, dan Support kini dapat mengelola tiket keluhan user melalui MCP sesuai boundary `ADR-049`, sementara Developer dan PO tetap tidak melihat maupun mengakses data pelapor (`reporterName`/`customerRef`):

1. **Kontrak & Pelonggaran `K4` Terkontrol (`@qlick/contracts`):**
   - `packages/contracts/src/mcpRead.ts`: `McpRoleCapabilities` menambah `canReadSupportTickets` (`owner`/`admin`/`qa`/`support`) dan `canLinkTicketBugs` (`owner`/`admin`/`qa`), serta skema `McpListTickets*` & `McpGetTicket*`.
   - `packages/contracts/src/mcpWrite.ts`: `McpCreateTicket*` (`reportedAt` opsional → `receivedAt`), `McpUpdateTicketStatus*` (wajib `closeReason` saat `closed`), `McpConvertTicketToBug*` (`featureTaskId` XOR `useProductionFixes`, `scope` `QA-012`), `McpLinkTicketBug*`, `McpAddTicketNote*`, `MCP_P16_TOOL_VISIBILITY`, serta genap `66` aturan pada `MCP_WRITE_TOOL_VISIBILITY`.
2. **Audit Atomik `ADR-052` & Guard `ADR-049`:**
   - `apps/api/src/modules/tickets/ticketService.ts`: menambahkan parameter opsional `options?: { auditMetadata?: Record<string, unknown> }` pada `createTicket`, `changeStatus`, `toBug` (diteruskan ke `bugService.createBugRecord` & `attachBug`), `linkBug`, dan `addNote` untuk menyimpan `{ actorType: 'agent', via: 'mcp', clientId }` di `ticket_events.payload_json` dan `bug_activities.metadata_json` dalam transaksi yang sama.
   - `apps/api/src/modules/mcp/mcpGuards.ts`: `assertWorkspaceActive` menerima `{ allowSupport?: boolean; allowedRoles?: readonly WorkspaceRole[] }` yang memeriksa role **sebelum** `archivedAt` agar Dev/PO/non-member tidak menerima bocoran status arsip (`FORBIDDEN:` sebelum `CONFLICT:`).
3. **Katalog Role Pasca-`P16`:**
   - **Owner / Admin:** `115` (`61` read, `54` write)
   - **QA:** `97` (`55` read, `42` write)
   - **PO:** `89` (`48` read, `41` write) — `0` akses tiket
   - **Developer:** `63` (`43` read, `20` write) — `0` akses tiket
   - **`support`-only:** `8` (`5` read, `3` write) — hanya `3` dasar + `5` tiket (`0` akses non-tiket / bug-linking)

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P16` (`S7`) dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 Wave 2 `Disetujui` Owner, Phase [PHASE-16](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-16.md)).
- **Work Readiness Assessment:** `6/16`, `Ready` untuk E2 + E3 (`2` read + `5` write, `0` migrasi DB, `0` perubahan UI `apps/web`).
- **User plan approval:** Disetujui Owner melalui `ok setuju` (`2026-12-21`, **Opsi 1** `reportedAt`) sebagai PR Tier 2 terpisah setelah merge `PR #269` (`P15` `2a1effa2`).
- **Approval Window / high-risk decisions:** Scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/tickets/ticketService.ts`, `apps/api/src/modules/mcp/**`, `docs/**`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P16.json`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, `AI-021` utuh, PR Tier 2 menunggu label `owner-approved`).
- **Agent capability and access:** Menulis kontrak, guard `assertWorkspaceActive`, parameter audit opsional `ticketService`, `2` read + `5` write handler/registrasi `K4`, serta unit & integration tests PostgreSQL di `.worktrees/wt-mcp-p16-tickets`; UAT E4 nyata di Production menunggu merge PR Tier 2.
- **AC-to-evidence matrix:**

| Acceptance Criterion | Required / achieved evidence level (E0–E4) | Primary evidence and environment | Verification status |
| --- | --- | --- | --- |
| `REQ-16` (`7` tool tiket + parity REST + audit `via: 'mcp'`) | E2 + E3 / E2 + E3 (E4 prod pending) | `mcpRead.test.ts`, `mcpWrite.test.ts`, `mcpP16Unit.test.ts`, PG `mcpP16TicketsPostgresIntegration.test.ts` (`reportedAt` → `receivedAt`, default server timestamp, sequential numbering, transisi status, `resolveBlockedReason`, `toBug` + `Perbaikan production` + audit `ticket_events`/`bug_activities`, `linkBug` `CONFLICT:`, `addNote` append-only) | Accepted for E2+E3 |
| `K4` `tools/list` (`115`/`97`/`89`/`63`/`8`), isolasi PII Dev/PO, blok `support` non-tiket | E2 + E3 / E2 + E3 | `mcpP16TicketsPostgresIntegration.test.ts`, `mcpP7`–`mcpP15` integration tests, & [authorization.md](../features/QLICKHUB-PRODUCT-MCP/authorization.md) | Accepted for E2+E3 |
| `AI-021` (`reportedAt` bebas konflik, `receivedAt` tetap terblokir) | E2 / E2 | `mcpWrite.test.ts`, `mcpP16Unit.test.ts`, `mcpKpiDataUnit.test.ts`, `mcpP16TicketsPostgresIntegration.test.ts` | Accepted for E2+E3 |

- **Evidence outcomes:** Seluruh uji kontrak (`141/141`), quality (`19/19`), web (`191/191`, `1136/1136`), suite penuh PostgreSQL `apps/api` (`934/938` dengan `4` ekspektasi tes yang diperbaiki lalu diverifikasi ulang `34/35` & `4/4` lulus), `db:verify:clean-migrations`, serta `validate` + `quality:check` + `sdlc:check` pada commit rebased `1dde9675` lulus (dirinci pada Validation di bawah).
- **Change Impact Map:** `Cross-boundary (contracts + ticketService optional audit param + MCP server + docs)` — zero perubahan route REST `/v1`, UI `apps/web`, maupun schema database.
- **Decision Snapshot:** Mengikuti **Opsi 1** (`reportedAt` opsional → `receivedAt`) agar daftar `MCP_AGENT_FORBIDDEN_INPUT_FIELDS` `AI-021` tidak diubah dan Support tetap bisa merekam jam komplain user yang masuk lebih awal.
- **Agent handoff and independent verification:** Siap ditinjau `CI / verify` serta Owner (`owner-approved`) pada PR Tier 2.
- **Quality review (`§2A.H`):**
  - _Reuse/DRY:_ Memakai ulang `ticketService`, `bugService.createBugRecord`, `assertWorkspaceActive`, `buildMcpAuditMetadata`, `parseOrBadRequest`, dan `BUG_SEVERITY_KPI_LABELS`.
  - _Duplicate/overlap:_ Zero duplikasi aturan transisi tiket maupun policy `ADR-049` di MCP.
  - _Obsolete/unused code & documentation:_ Memperbarui `authorization.md`, katalog role (`115`/`97`/`89`/`63`/`8`), `66` write rules, status `P15`/`P16`, dan `TODO.md`.
  - _Boundary & best practice:_ Zero field `receivedAt` di schema MCP, zero bocoran status arsip ke Dev/PO, zero edit/hapus `ticket_events`, zero akses non-tiket bagi `support`.
- **Cross-layer quality gates:** Frontend React SPA tidak berubah (`0` file `apps/web`). Database tidak menambah migrasi/tabel (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-049`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `QA-012`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Menambah `2` tool read & `5` tool write pada `/mcp`; REST `/v1` kompatibel penuh.
- **Authorization impact:** Pelonggaran `K4` terkontrol khusus `5` tool tiket untuk role `support`; `convert_ticket_to_bug` & `link_ticket_bug` tetap `owner`/`admin`/`qa`; Dev/PO tetap `FORBIDDEN:` (sebelum cek `archivedAt`); Workspace arsip `CONFLICT:`; `support` tetap terblokir di seluruh modul non-tiket.
- **Migration risk:** None (`0` migrasi baru).

## Changed files

- `packages/contracts/src/{mcpRead.ts,mcpRead.test.ts,mcpWrite.ts,mcpWrite.test.ts}` — capability `canReadSupportTickets`/`canLinkTicketBugs`, skema `P16`, `MCP_P16_TOOL_VISIBILITY` (`66` total aturan write), dan uji kontrak `K4`/`AI-021`.
- `apps/api/src/modules/tickets/ticketService.ts` — parameter opsional `options?: { auditMetadata?: Record<string, unknown> }` pada mutasi tiket.
- `apps/api/src/modules/mcp/{mcpGuards.ts,mcpReadService.ts,mcpReadToolRegistrations.ts,mcpWriteService.ts,mcpWriteToolRegistrations.ts}` — opsi `{ allowSupport, allowedRoles }` pada `assertWorkspaceActive` dan handler/registrasi `K4` untuk `7` tool `P16`.
- `apps/api/src/modules/mcp/__tests__/{mcpP16Unit.test.ts,mcpP16TicketsPostgresIntegration.test.ts,mcpKpiDataUnit.test.ts,mcpP1bToolsPostgresIntegration.test.ts,mcpP7ReadPostgresIntegration.test.ts,mcpP8aWritePostgresIntegration.test.ts,mcpP11BugReadWritePostgresIntegration.test.ts,mcpP12TaskReadinessPostgresIntegration.test.ts,mcpP13aSpecsReqPostgresIntegration.test.ts,mcpP13bBriefDocsTracePostgresIntegration.test.ts,mcpP14QaAdvancedPostgresIntegration.test.ts,mcpP15LeaderPersonalPostgresIntegration.test.ts}` — unit & PostgreSQL integration tests serta pembaruan role counts (`115`/`97`/`89`/`63`/`8`).
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,authorization.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-16.md}`, `quality/manifests/QLICKHUB-PRODUCT-MCP-P16.json`, `docs/reports/QLICKHUB_MCP_P16_TICKETS_2026-12-21.md`, & `TODO.md` — dokumentasi SDLC, manifest kualitas, laporan, dan status backlog.

## Validation

Seluruh rangkaian uji dijalankan pada worktree `.worktrees/wt-mcp-p16-tickets` (`feat/mcp-p16-tickets`, `0` migrasi baru, `0` perubahan `apps/web`):

1. **Verifikasi E2 + E3 pada `2a1effa2` (kode produksi final `P16`, `0` perubahan backend di `2a1effa2..1dde9675`):**
   - `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web` dengan `1900 modules transformed`).
   - `npm --prefix packages/contracts run test` — **`141 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk `mcpRead.test.ts` & `mcpWrite.test.ts`).
   - `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
   - `npm run migrations:prod:check` — **`Production is up to date (20261217000109-add-qa-kpi-scope-and-critical-risk.cjs).`**
   - `npm --prefix apps/web run test -- --maxWorkers=2` — **`Test Files 191 passed (191)`**, **`Tests 1136 passed (1136)`**.
   - Suite penuh PostgreSQL `apps/api` (disposable DB dengan resolusi `@qlick/contracts` terisolasi ke worktree) — **`934 passed, 4 failed, 0 skipped`** (`207 suites`; 4 kegagalan berasal dari ekspektasi tes baru/lama: wrapper `{ ticket }` & enum `'phone'` pada `mcpP16TicketsPostgresIntegration.test.ts`, serta daftar `support` `3` → `8` pada `mcpP7ReadPostgresIntegration.test.ts` dan `mcpP8aWritePostgresIntegration.test.ts`).
   - Re-test terarah pasca perbaikan ekspektasi (`mcpP16Unit`, `mcpKpiDataUnit`, `mcpP16TicketsPostgresIntegration`, `mcpP7ReadPostgresIntegration`, `mcpP8aWritePostgresIntegration`, `ticketApiIntegration`, `ticketBugLinkApiIntegration`) — **`34 passed, 1 failed, 0 skipped`** (sisa 1 baris fixture `resolvedAt`/`verifiedAt` untuk `ck_bugs_lifecycle_timestamps`), lalu re-run `mcpP16TicketsPostgresIntegration.test.ts` — **`4 passed, 0 failed, 0 skipped`**.
   - `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_65508.`**

2. **Pasca-rebase `origin/main` @ `1dde9675` (commit final `P16`, hanya `#270` docs & `#271` refactor UI `apps/web`):**
   - `npm run build`, `npm run docs:check`, `npm run validate`, `npm run quality:check -- --base origin/main` (`32 changed file(s)`), `npm run sdlc:check -- --base origin/main`, dan `node scripts/checkTier.mjs --base origin/main` (`Tier 2`) diverifikasi pada commit final sebelum push.

## Risks or follow-up

- Dengan selesainya `P16` (`S7`), seluruh slice Wave 2 **`P10`–`P16`** pada `QLICKHUB-PRODUCT-MCP` telah diimplementasikan. Sisa pekerjaan lintas program adalah `QA-KPI-DATA` (`KD-P2`, `KD-P3`) serta penutupan `G5`/`G6` melalui UAT E4 nyata di Production.

## Human decision summary

Slice `P16` (`S7`) menghadirkan `2` tool read & `5` tool write `USER-TICKETS` lewat MCP dengan **Opsi 1** (`reportedAt` → `receivedAt`, `AI-021` utuh), pelonggaran `K4` khusus tiket untuk role `support`, isolasi PII Dev/PO (`ADR-049`), audit `via: 'mcp'`, `0` migrasi DB, & `0` perubahan `apps/web`. Merge PR Tier 2 menunggu review Owner dan label `owner-approved`.
