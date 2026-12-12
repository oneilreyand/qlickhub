# USER-TICKETS — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, AUTH-013, DATA-005

Status: Disetujui G2 2026-12-08. TK-P1 membuat semua tabel (termasuk `ticket_bug_links` dan `tasks.system_kind` untuk TK-P2) dalam satu migrasi `20261209000106`. Endpoint TK-P1: daftar, buat, detail, status. TK-P2/P3 (2026-12-12): `to-bug`, `link-bug`, `notes`; detail tiket menambah `linkedBugs` dan `resolveBlockedReason`; detail bug menambah `tickets`.

## Data and relations

- Enum role Workspace menambah `support` (`workspace_members.role`, `WorkspaceRoleSchema`,
  `AssignableWorkspaceRoleSchema`).
- `support_tickets`: `id`, `workspace_id`, `number` (urut per Workspace, unik), `title`, `description`,
  `severity` (enum bug), `channel` (`whatsapp | email | phone | in_app | other`), `received_at`,
  `reporter_name`, `customer_ref` (nullable), `status` (`new | in_review | waiting_on_user | in_progress |
resolved | closed`), `close_reason` (wajib bila `closed`), `created_by`, `created_at`, `updated_at`,
  `external_ref` (nullable, unik per Workspace; dipakai TICKET-INTEGRATION).
- `ticket_events` (append-only): `ticket_id`, `actor_id`, `type` (`status_changed | note | reply |
linked_bug | unlinked_bug`), `payload_json`, `created_at`.
- `ticket_bug_links`: `ticket_id`, `bug_id` (unik per pasangan), `linked_by`, `linked_at`.
- Bug dari tiket: `bugs.source = 'user_ticket'` (BUG-SOURCES). Feature penampung per Workspace: task root
  berjudul "Perbaikan production", ditandai `tasks.system_kind = 'production_fixes'` agar tidak dibuat ganda.

## API and executable contract

Contract baru `packages/contracts/src/ticket.ts`.

- `GET/POST /v1/workspaces/:workspaceId/tickets`, `GET /v1/workspaces/:workspaceId/tickets/:number`.
- `POST /v1/workspaces/:workspaceId/tickets/:number/status` `{ status, closeReason? }` — transisi divalidasi server (AC-4.1, AC-4.2).
- `POST /v1/workspaces/:workspaceId/tickets/:number/notes` `{ kind: 'note' | 'reply', body }` (TK-P3).
- `POST /v1/workspaces/:workspaceId/tickets/:number/to-bug` `{ featureTaskId | useProductionFixes: true, requirementId?, severity, assigneeId, title?, reproductionDetails? }` (TK-P2).
- `POST /v1/workspaces/:workspaceId/tickets/:number/link-bug` `{ bugId }` (TK-P2).
- Bug detail menambah `tickets: { count, items: [{ number, title, description, channel }] }` tanpa data
  pelapor untuk Developer/PO.

## Boundary notes

Terdampak: enum role dan semua middleware role (role baru harus ditolak di modul lain), modul baru
`tickets`, modul `bugs` (pembuatan dari tiket, ringkasan tiket), Tim & Akses (peran `support`), navigasi
"Bug & Tiket". Tidak terdampak: alur resolusi/retest bug. Dipakai oleh TICKET-SLA dan TICKET-INTEGRATION.
