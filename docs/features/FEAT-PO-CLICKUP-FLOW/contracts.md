# FEAT-PO-CLICKUP-FLOW — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-001, DOMAIN-005, FLOW-002, FLOW-004, RELEASE-001

## Data and relations

Feature ini tidak menambah tabel database, kolom, atau migrasi baru. Seluruh data Feature, Subtask, Product Brief, Requirement, Acceptance Criteria, Activity, Comment, Bug, dan Release Decision tetap memakai model Sequelize dan aturan relasi existing di Workspace yang sama.

## API and executable contract

Semua operasi UI pada Phase 1 menggunakan kontrak dan endpoint existing di `packages/contracts/src`:

- `GET /v1/workspaces/:workspaceId/tasks/:taskId` — membaca detail Feature
- `PATCH /v1/workspaces/:workspaceId/tasks/:taskId` — mutasi inline properti planning (`status`, `priority`, `startDate`, `dueDate`, `folderId`) untuk Planner
- `GET /v1/workspaces/:workspaceId/release-decisions/...` — membaca snapshot kesiapan rilis dan mencatat `ReleaseDecision`
- `GET/POST /v1/workspaces/:workspaceId/tasks/:taskId/comments` dan `activity` — membaca/menulis Diskusi dan Aktivitas di Right Rail

## Boundary notes

- **Frontend (`apps/web/`):** Perubahan presentasi, komposisi Split-View, dan interaksi inline di halaman Feature Detail.
- **Backend & Database (`apps/api/`, `database/`):** Tidak diubah pada Phase 1; validasi jadwal `FLOW-004`/`DOMAIN-005` dan otorisasi `FLOW-002` tetap dijalankan di server.

### Folder dan perpindahan task

| Endpoint                                                     | Operasi                               | Definisi route                                                               |
| ------------------------------------------------------------ | ------------------------------------- | ---------------------------------------------------------------------------- |
| `DELETE /v1/workspaces/:workspaceId/folders/:folderId`       | Arsipkan folder melalui alias DELETE. | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L30) |
| `GET /v1/workspaces/:workspaceId/folders/tree`               | Baca pohon folder Workspace.          | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L20) |
| `PATCH /v1/workspaces/:workspaceId/folders/:folderId`        | Perbarui folder.                      | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L26) |
| `PATCH /v1/workspaces/:workspaceId/folders/:folderId/move`   | Pindahkan folder melalui alias PATCH. | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L28) |
| `POST /v1/workspaces/:workspaceId/folders/:folderId/archive` | Arsipkan folder.                      | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L29) |
| `PUT /v1/workspaces/:workspaceId/folders/:folderId/move`     | Pindahkan folder.                     | [folderRoutes.ts](../../../apps/api/src/modules/folders/folderRoutes.ts#L27) |
| `PUT /v1/workspaces/:workspaceId/tasks/:taskId/move`         | Pindahkan task.                       | [taskRoutes.ts](../../../apps/api/src/modules/tasks/taskRoutes.ts#L150)      |
