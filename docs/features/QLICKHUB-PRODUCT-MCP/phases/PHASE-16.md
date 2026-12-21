# QLICKHUB-PRODUCT-MCP — Build Phase P16 (`S7`: Tiket User / Support)

**Status:** Disetujui
**Baseline:** `origin/main` @ `1dde9675` (rebased bersih pasca `P15` `PR #269` `2a1effa2` dan PR `#270`–`#271`)
**Worktree & Branch:** `.worktrees/wt-mcp-p16-tickets` · `feat/mcp-p16-tickets`
**WRA:** 6/16 (`Ready` untuk E2 + E3 — `2` tool read-only & `5` tool write terfilter `K4`, `0` migrasi DB, `0` perubahan UI `apps/web`)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-049`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `QA-012`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P16

Disetujui Owner pada `2026-12-21` melalui `ok setuju` (**Opsi 1**: `create_ticket` menerima `reportedAt` opsional ISO-8601 yang dipetakan ke `receivedAt` milik `ticketService.createTicket` agar daftar `MCP_AGENT_FORBIDDEN_INPUT_FIELDS` `AI-021` tetap utuh 100%).

- **Scope:**
  - Read (`2`, `TICKET_READ_TOOLS`, `canReadSupportTickets`: `owner`/`admin`/`qa`/`support`): `list_tickets`, `get_ticket`.
  - Write (`5`, `MCP_P16_TOOL_VISIBILITY`, `readOnlyHint: false`, `destructiveHint: false`, wajib `confirmation`, audit `{ actorType: 'agent', via: 'mcp', clientId }` pada `ticket_events.payload_json` dan `bug_activities.metadata_json`):
    - `create_ticket`, `update_ticket_status`, `add_ticket_note` (`canReadSupportTickets`, `assertWorkspaceActive` `{ allowSupport: true, allowedRoles }`)
    - `convert_ticket_to_bug`, `link_ticket_bug` (`canLinkTicketBugs`: `owner`/`admin`/`qa` saja, `assertWorkspaceActive` `{ allowedRoles }`)
- **Batas keamanan & larangan:**
  - Developer & PO **ditolak** (`FORBIDDEN:` sebelum pemeriksaan `archivedAt`) dan tidak melihat tool tiket pada `tools/list` (`ADR-049`).
  - `support`-only **hanya** memperoleh `8` tool (`3` dasar + `5` tiket) dan tetap ditolak pada `convert_ticket_to_bug`, `link_ticket_bug`, serta seluruh modul non-tiket.
  - `0` migrasi database, `0` perubahan UI `apps/web`, `0` perubahan route REST `/v1`, tanpa `TICKET-SLA` / integrasi eksternal (`BUG-INTAKE-SLA`), tanpa `KD-P2`/`KD-P3` (`QA-KPI-DATA`), tanpa edit/hapus `ticket_events`.
- **Target merge:** PR **Tier 2** (`apps/api/src/modules/mcp/**`, `quality/**`) dengan auto-merge `SQUASH`, menunggu label `owner-approved` dari Owner.
