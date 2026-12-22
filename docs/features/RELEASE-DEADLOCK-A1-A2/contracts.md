# RELEASE-DEADLOCK-A1-A2 — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, RELEASE-003, RELEASE-004

## Data and relations

Tidak ada tabel atau migrasi baru. Sign-off `rejected` memakai `qa_sign_offs` yang sudah ada dengan
snapshot readiness berisi kode gate yang gagal.

## API and executable contract

Endpoint tetap: `POST /workspaces/:id/features/:featureId/qa-sign-offs` dan
`.../release-decisions` (`packages/contracts/src/releaseDecision.ts`). Phase 1 tidak mengubah kontrak.
Phase 2 menambah nilai enum gate `unverified_bugs`.

## Boundary notes

Terdampak: service release decision, panel persetujuan QA. Tidak terdampak: gate bukti QA, alur QA
selesai, baseline.

### Readiness dan histori rilis

| Endpoint                                                                                                     | Operasi                                               | Definisi route                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET /v1/workspaces/:workspaceId/features/:featureTaskId/release-records`                                    | Baca histori QA Sign-off dan keputusan rilis Feature. | [releaseDecisionRoutes.ts](../../../apps/api/src/modules/releaseDecisions/releaseDecisionRoutes.ts#L25) |
| `GET /v1/workspaces/:workspaceId/release-readiness`                                                          | Baca readiness rilis Workspace.                       | [releaseDecisionRoutes.ts](../../../apps/api/src/modules/releaseDecisions/releaseDecisionRoutes.ts#L19) |
| `POST /v1/workspaces/:workspaceId/features/:featureTaskId/qa-sign-offs/:qaSignOffId/cancellation`            | Batalkan QA Sign-off Feature.                         | [releaseDecisionRoutes.ts](../../../apps/api/src/modules/releaseDecisions/releaseDecisionRoutes.ts#L36) |
| `POST /v1/workspaces/:workspaceId/features/:featureTaskId/release-decisions`                                 | Catat keputusan rilis Feature.                        | [releaseDecisionRoutes.ts](../../../apps/api/src/modules/releaseDecisions/releaseDecisionRoutes.ts#L41) |
| `POST /v1/workspaces/:workspaceId/features/:featureTaskId/release-decisions/:releaseDecisionId/cancellation` | Batalkan keputusan rilis Feature.                     | [releaseDecisionRoutes.ts](../../../apps/api/src/modules/releaseDecisions/releaseDecisionRoutes.ts#L46) |
