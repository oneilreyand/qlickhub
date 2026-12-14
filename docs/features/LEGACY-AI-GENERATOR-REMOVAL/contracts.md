# LEGACY-AI-GENERATOR-REMOVAL — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** CONTRACT-001

| Item                                        | Sebelum                                                                                                                        | Sesudah                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Endpoint                                    | `POST /v1/workspaces/:workspaceId/ai/generate-task-draft`, `…/chat-refinement`, `…/synthesize-from-chat`, `…/apply-task-draft` | Dihapus (404)                                                                                                                |
| `packages/contracts/src/aiTaskGenerator.ts` | Skema generate, clarification, citation, response, chat, synthesize, apply input/response                                      | Hanya `GeneratedRequirementDraftSchema`, `GeneratedSubtaskDraftSchema`, `ApplyTaskDraftInputSchema` (dipakai writer bersama) |
| Data / migrasi                              | —                                                                                                                              | Tidak ada perubahan; activity lama tetap tersimpan                                                                           |
