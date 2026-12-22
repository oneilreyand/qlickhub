# TASK-DESCRIPTION-LIMIT — Data, API, and Shared Contracts

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, CONTRACT-001

## Data and relations

`tasks.description` tetap `TEXT`; tidak ada migrasi atau backfill. Aktivitas `*.updated` tetap menyimpan
nilai lama dan baru, sehingga barisnya bisa lebih besar.

## API and executable contract

| Permukaan                                                                                                                                              | Sebelum | Sesudah                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | -------------------------------------- |
| `POST /v1/workspaces/:workspaceId/tasks`, `POST /v1/workspaces/:workspaceId/tasks/:taskId/subtasks`, `PATCH /v1/workspaces/:workspaceId/tasks/:taskId` | 5.000   | `TASK_DESCRIPTION_MAX_LENGTH` (20.000) |
| Tool MCP `create_task`, `create_subtask`, `update_task`                                                                                                | 5.000   | Konstanta yang sama                    |

Sumber: `packages/contracts/src/task.ts`. Perubahan kompatibel: semua masukan yang dulu sah tetap sah.
Klien MCP yang menyimpan skema lama baru melihat batas baru setelah memuat ulang daftar tool.

## Boundary notes

Tidak berubah: komentar, `reviewNotes`, isian Feature Spec, draf Subtask AI, dan batas badan
permintaan 100 kB.
