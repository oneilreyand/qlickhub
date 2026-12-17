# BE-HYGIENE-TIER2-P2 — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-018, AI-020

| Action                           | Owner / Admin                    | PO                             | Developer     | QA                             | Backend enforcement and evidence                                                   |
| -------------------------------- | -------------------------------- | ------------------------------ | ------------- | ------------------------------ | ---------------------------------------------------------------------------------- |
| Endpoint admin workspace         | Diizinkan sesuai policy existing | Ditolak (403) kecuali terpisah | Ditolak (403) | Ditolak (403)                  | `requireWorkspaceMember(ADMIN_ROLES)` & `isAdmin()` / `isWorkspaceAdminOrOwner()`  |
| Mutasi release / readiness admin | Diizinkan sesuai override admin  | Ditolak kecuali owner/PO rule  | Ditolak (403) | Ditolak sesuai policy existing | `policies/releaseDecisionPolicy.ts`, `policies/featureReadinessPolicy.ts`          |
| Akses auth security / MCP admin  | Diizinkan (`owner`, `admin`)     | Ditolak (403)                  | Ditolak (403) | Ditolak (403)                  | `authSecurityEventService.ts`, `auth.routes.ts`, `mcpReadService.ts` + integration |

UI visibility is not authorization. Aturan RBAC efektif tetap mengikuti `docs/1_ARCHITECTURE.md` dan `docs/2_WORKFLOW_AND_ROLES.md`; PR ini hanya memusatkan daftar peran `['owner', 'admin']` menjadi `ADMIN_ROLES` tanpa menambah atau mencabut izin role mana pun.
