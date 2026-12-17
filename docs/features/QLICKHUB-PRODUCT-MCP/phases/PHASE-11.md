# QLICKHUB-PRODUCT-MCP — Build Phase P11 (`S2`: Bug Read & Edit Pack)

**Status:** Disetujui
**Baseline:** `origin/main` @ `5a4efe34` (pasca Wave 2 G0–G3 Docs PR `#228`, `#229`, `#230`)
**Worktree & Branch:** `.worktrees/wt-mcp-p11-bug-read-edit` · `feat/mcp-p11-bug-read-edit`
**WRA:** 6/16 (`Ready` untuk E2 + E3 — `6` tool read-only & `1` tool edit Bug, `0` migrasi DB, `0` perubahan UI `apps/web`)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `QA-011`, `QA-012`, `ADR-043`, `ADR-048`, `ADR-049`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P11

- **Persetujuan Owner:** `pilih b` (`2026-12-17`) terhadap rencana Wave 2 (`REQ-11`, WRA `6/16`, `Ready`), menjaga pemisahan penuh dari 5 tool `QA-KPI-DATA` (`KD-P2`/`KD-P3`) dan pagar `AI-021`, serta Approval Window slice **`P11`** (`QLICKHUB-PRODUCT-MCP-P11`) sebagai PR Tier 2 terpisah dengan `0` migrasi database.
- **Ruang lingkup (`6` tool read-only `readOnlyHint: true` + `1` tool mutasi `update_bug` `readOnlyHint: false`, seluruhnya `destructiveHint: false`, `openWorldHint: false`):**
  1. Kontrak ketat `@qlick/contracts`: [mcpRead.ts](../../../../packages/contracts/src/mcpRead.ts) & [mcpRead.test.ts](../../../../packages/contracts/src/mcpRead.test.ts) (`McpBugScopeInputSchema`, `McpListMyBugs*`, `McpListBugs*`, `McpGetBug*`, `McpGetBugTriageOptions*`, `McpGetBugRetestHistory*`, `McpListBugActivity*`), serta [mcpWrite.ts](../../../../packages/contracts/src/mcpWrite.ts) & [mcpWrite.test.ts](../../../../packages/contracts/src/mcpWrite.test.ts) (`McpUpdateBug*`, `MCP_P11_TOOL_VISIBILITY`, gabungan `23` aturan pada `MCP_WRITE_TOOL_VISIBILITY`, penolakan `environment` & seluruh field `MCP_AGENT_FORBIDDEN_INPUT_FIELDS`).
  2. Propagasi `options?: { auditMetadata?: Record<string, unknown> }` pada `bugService.updateBug` di [bugService.ts](../../../../apps/api/src/modules/bugs/bugService.ts) ke aktivitas `bug_assigned`, transisi status (`bug_work_started`, dll.), dan `bug_updated` dalam transaksi PostgreSQL yang sama tanpa mengubah perilaku REST.
  3. Registrasi `6` tool read-only Bug di [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts) & [mcpReadToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts):
     - Shared non-`support` (`5` tool `SHARED_READ_TOOLS`): `list_my_bugs`, `list_bugs`, `get_bug`, `get_bug_retest_history`, `list_bug_activity`.
     - QA & Leader (`1` tool `BUG_TRIAGE_READ_TOOLS`, `capabilities.isQa || capabilities.isLeader`): `get_bug_triage_options`.
  4. Registrasi `1` tool mutasi `update_bug` di [mcpWriteService.ts](../../../../apps/api/src/modules/mcp/mcpWriteService.ts) & [mcpWriteToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts) (`capabilities.isQa || capabilities.isLeader || capabilities.isDeveloper`) dengan guard [mcpGuards.ts](../../../../apps/api/src/modules/mcp/mcpGuards.ts) (`assertWorkspaceActive`), pagar `AI-021`, petunjuk label KPI `BUG_SEVERITY_KPI_LABELS`, dan audit atomik `{ actorType: 'agent', via: 'mcp', clientId }`.
  5. Unit & PostgreSQL integration tests: [mcpP11BugReadWriteUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP11BugReadWriteUnit.test.ts), [mcpP11BugReadWritePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP11BugReadWritePostgresIntegration.test.ts), serta pembaruan assertion pada [mcpKpiDataUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpKpiDataUnit.test.ts), [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts) (`41` owner, `28` dev), dan [mcpP7ReadPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts).
  6. Dokumentasi operasional & SDLC: [setup.md](../setup.md), [contracts.md](../contracts.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [README.md](../README.md), [TODO.md](../../../../TODO.md), laporan verifikasi, dan manifest kualitas `P11`.
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), `update_bug_kpi_fields` & tool `QA-KPI-DATA` `KD-P2`/`KD-P3` (`SDLC-001` non-overlap), upload/preview lampiran biner, UI `apps/web` (`0` file), atau penambahan label `owner-approved`.

## Keputusan Teknis P11

- **Paritas REST + Penghilangan `environment` pada `update_bug`:** Di `bugService.updateBug`, loop field perubahan mencakup `assigneeId`, `title`, `severity`, `scope`, `reproductionDetails`, `resolutionNotes`, serta `status`; field `environment` sengaja tidak diterima `McpUpdateBugInputSchema` (`.strict()`) agar schema jujur menolak parameter yang diabaikan server.
- **Pagar Keamanan & Privasi (`AUTH-013` + `USER-TICKETS` + `QA-011` + `AI-021`):**
  - `list_my_bugs`, `list_bugs`, `get_bug`, `get_bug_retest_history`, dan `list_bug_activity` memanggil service kanonis `bugService.*` sehingga Developer non-assignee dibatasi ke Bug pada Feature terbaca / temuan sendiri (`AUTH-013`), tiket terhubung pada `get_bug` disanitasi tanpa PII pelapor (`USER-TICKETS` `AC-3.2`), dan akun `support`-only tidak melihat tool P11 maupun memanggilnya (`-32602`).
  - `get_bug_triage_options` (`QA`/`Owner`/`Admin`) hanya memaparkan daftar opsi Requirement Code/Title lingkup Feature (`QA-011`) dan tersembunyi dari PO/Developer.
  - `update_bug` mewajibkan Workspace aktif (`CONFLICT:` bila arsip), membatasi Developer ter-assign hanya pada `status` (`open`/`reopened` → `in_progress`) & `resolutionNotes`, melarang PO (`-32602`), menolak seluruh field terlarang `AI-021`, dan menulis `{ actorType: 'agent', via: 'mcp', clientId }` atomik ke `bug_activities`.

## Verifikasi Slice P11

Bukti verifikasi penuh tercatat pada [laporan P11](../../../reports/QLICKHUB_MCP_P11_BUG_READ_EDIT_2026-12-17.md).

- PR **Tier 2** (`packages/contracts/src/**`, `apps/api/src/modules/bugs/**`, `apps/api/src/modules/mcp/**`, `quality/**`).
