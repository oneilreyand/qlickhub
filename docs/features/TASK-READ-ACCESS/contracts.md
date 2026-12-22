# TASK-READ-ACCESS — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-001

## Data and relations

Tidak ada tabel, kolom, indeks, atau migrasi baru. Pemeriksaan membaca `tasks`
(`id`, `parent_task_id`, `assignee_id`, `reporter_id`) dalam Workspace yang sama.

## API and executable contract

Tidak ada endpoint atau field baru. Route Phase 1 dapat menjawab 403 `FORBIDDEN` (Problem Details
yang sama dengan detail task) bagi Developer/QA tanpa akses task. Bentuk respons sukses tidak
berubah; `packages/contracts` tidak diubah.

## Boundary notes

Biaya tambahan per request Developer/QA: satu `SELECT` task dan satu `COUNT` Subtask. Planner tidak
terkena query tambahan.

### Lampiran

| Endpoint                                                                           | Operasi                   | Definisi route                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| `DELETE /v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId`       | Hapus lampiran dari task. | [attachmentRoutes.ts](../../../apps/api/src/modules/attachments/attachmentRoutes.ts#L35) |
| `GET /v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/download` | Unduh lampiran task.      | [attachmentRoutes.ts](../../../apps/api/src/modules/attachments/attachmentRoutes.ts#L29) |

### Aktivitas

| Endpoint                                                 | Operasi              | Definisi route                                                         |
| -------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------- |
| `GET /v1/workspaces/:workspaceId/tasks/:taskId/activity` | Baca aktivitas task. | [taskRoutes.ts](../../../apps/api/src/modules/tasks/taskRoutes.ts#L41) |
