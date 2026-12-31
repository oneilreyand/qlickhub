# WORK-MUTATION-ROLES — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-31
**Applicable Policy IDs:** SDLC-001, SDLC-002

**PRD:** [product.md](product.md)

WRA 8/16 (authorization, empat modul API, kontrak aditif, layar; tanpa migrasi): jalur Penuh.

## 1. Peta phase

| Phase | Isi                                            | AC         |
| ----- | ---------------------------------------------- | ---------- |
| P1    | Aturan perubahan di server, layar, dan dokumen | AC-1–AC-10 |

## 2. Task per phase

### Phase 1 — Aturan perubahan

| Task    | Layer | Isi                                                                                                            |
| ------- | ----- | -------------------------------------------------------------------------------------------------------------- |
| P1-DOC  | Docs  | ADR-063, AUTH-003/021/022, FLOW-014, QA-001, Workflow §4, Architecture §5, folder ini                          |
| P1-BE-1 | BE    | `qaFeatureScope.ts`, `taskPolicy.ts`, `taskLifecycle.ts`, `taskAssignment.ts`                                  |
| P1-BE-2 | BE    | `testCaseService.ts`, `testCycleService.ts`, `qaDocumentService.ts`, `qaDocumentRoutes.ts`                     |
| P1-BE-3 | BE    | `memberOpenWork.ts`, `workspaceMembership.ts`, `memberAccess.ts`, `workspacePermissions.ts`, kontrak           |
| P1-FE-1 | FE    | `MemberAccessCellModal`, `SubtaskAccordionItem`, `CreateSubtaskModal`, `QaDocumentsManager`, `useAssigneeName` |
| P1-QA-1 | QA    | Suite API di PostgreSQL, suite web, E2E                                                                        |

## 3. Stop condition

Berhenti bila sebuah alur sah yang ada ikut tertolak tanpa jalan lain bagi pemakainya.
