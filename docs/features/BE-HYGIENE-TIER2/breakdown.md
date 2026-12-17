# BE-HYGIENE-TIER2 — Breakdown

**Status:** Disetujui
**Applicable Policy IDs:** SDLC-001, SDLC-002, AI-020

## Jalur & WRA

**Jalur:** Standar (**WRA 5/16** — Kejelasan: 0, Lapisan: 0, Data/migrasi: 0, Authorization: 1 [refactor file policy/middleware tanpa ubah aturan], Shared contract: 0, Ketersinggungan: 2, Validasi: 2, Ketergantungan eksternal: 0).

## Phase

```mermaid
flowchart LR
  P1["Phase 1: Tier 2 hygiene refactor<br/>AC-1.1, AC-1.2, AC-1.3"]
```

### Phase 1 — Policy, Middleware, Error Envelope, and MCP Hygiene

- **Scope:**
  - `apps/api/src/http/problemDetails.ts` (`sendProblem`, hapus alias `formatProblemDetails`).
  - `apps/api/src/http/middleware/{validateParams,requireTaskReadAccess,workspaceArchive,rateLimit}.ts` dan `apps/api/src/app.ts`.
  - `apps/api/src/policies/{workspacePolicy,taskPolicy,taskLinkPolicy,releaseDecisionPolicy,featureReadinessPolicy,attachmentPolicy,qaDocumentPolicy,requirementPolicy}.ts`.
  - `apps/api/src/modules/mcp/{mcpValidation,mcpGuards,mcpReadToolRegistrations,mcpWriteToolRegistrations,mcpRoutes,mcpOAuthRoutes,mcpServerFactory,mcpGroomingService,mcpPromptRegistrations}.ts`.
  - Konsumsi `PLANNER_ROLES`/`isPlanner` dan `validateWorkspaceId` pada file route/service yang sebelumnya menduplikasi literal/middleware tersebut.
- **Stop condition:** Berhenti bila ditemukan perubahan perilaku otorisasi, kontrak, atau kebutuhan menyentuh dependensi (`package.json`).
