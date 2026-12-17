# BE-HYGIENE-TIER2 — PHASE-01

**Status:** Selesai
**Applicable Policy IDs:** SDLC-001, AI-020

## Approval Window

- **Baseline:** branch `refactor/be-dry-cleanup` (PR #224, di atas `origin/main` `73a6f173`).
- **Disetujui:** Owner (`oneilreyand`), 2026-12-17, pesan user: "jalankan semua".
- **Urutan aksi:** edit → validate & test → commit → push `refactor/be-hygiene-tier2` → buka PR Tier 2 → aktifkan auto-merge (menunggu label `owner-approved`).

## Log Perubahan

- `http/problemDetails.ts`: tambah `sendProblem`; `formatProblemDetails` dipertahankan hanya sebagai compat alias yang diuji `problemDetails.test.ts` (0 pemakai produksi).
- `http/middleware/validateParams.ts`: ekstrak `validateWorkspaceId`, dipakai di `capacityRoutes.ts` & `workQueueRoutes.ts`.
- `http/middleware/requireTaskReadAccess.ts`: pakai `UUID_PATTERN` & `sendProblemDetails`.
- `http/middleware/workspaceArchive.ts` & `app.ts`: pakai `sendProblem`.
- `http/middleware/rateLimit.ts`: hapus `export` pada 4 konstanta internal-only.
- `policies/workspacePolicy.ts`: hapus dead export `requireWorkspaceAdmin`, pakai `PLANNER_ROLES` & `sendProblem`, perlebar tipe `allowedRoles` ke `readonly WorkspaceRole[]`.
- `policies/taskPolicy.ts`: ekstrak `hasForbiddenPlanningFieldChange`.
- `policies/taskLinkPolicy.ts`: hapus `export` internal-only pada `TaskLinkAuthorizationError`.
- `policies/{releaseDecisionPolicy,featureReadinessPolicy}.ts` serta route/service terkait: pakai `PLANNER_ROLES` / `isPlanner` menggantikan literal `['owner', 'admin', 'po']`.
- `policies/{attachmentPolicy,qaDocumentPolicy,requirementPolicy,taskPolicy}.ts`: hapus re-export redundan `isPlanner` dan perbarui impor di `taskBlockers.ts` & `taskAssignment.ts`.
- `modules/mcp/*`: satukan `UUID_PROP` (`mcpValidation.ts`), satukan `guardEnabled` (`mcpGuards.ts`), pakai `UUID_PATTERN` (`mcpServerFactory.ts`), dan hapus `export` internal-only (`requirePlannerMember`, `parseMcpPromptArguments`, `MCP_WRITE_TOOL_SPECS`).
