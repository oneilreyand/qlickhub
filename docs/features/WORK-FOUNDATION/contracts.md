# WORK-FOUNDATION — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, CONTRACT-001, DATA-002, DATA-006

## Data and relations

| Entitas               | Kepemilikan | Kolom utama                                                                                                                           | Catatan                                                                   |
| --------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `workspaces` (+kolom) | Workspace   | `timezone` (IANA, default `Asia/Jakarta`), `working_days` (int[] ISO 1–7, default 1–5), `default_weekly_capacity_points` (default 15) | aditif                                                                    |
| `workspace_holidays`  | Workspace   | `workspace_id`, `date`, `name`, `created_by`                                                                                          | unik (`workspace_id`, `date`); ikut hapus permanen Workspace (`DATA-003`) |
| `tasks.effort`        | Workspace   | enum nullable `xs,s,m,l,xl`                                                                                                           | poin hanya di contracts                                                   |
| `user_capacities`     | User        | `user_id` PK, `weekly_points` (1–200), `updated_by`                                                                                   | lintas Workspace                                                          |
| `user_time_off`       | User        | `user_id`, `start_date`, `end_date`, `created_by`                                                                                     | tanpa alasan                                                              |
| `task_blockers`       | Workspace   | `workspace_id`, `task_id`, `category`, `description`, `pic_user_id`, `opened_by/at`, `resolved_by/at`, `resolution_note`              | indeks (`workspace_id`, `resolved_at`), (`task_id`)                       |

Semua migrasi aditif, punya `down`, dan diuji dari database bersih (`DATA-002`).

## API and executable contract

Contract baru: `packages/contracts/src/workCalendar.ts`, `blocker.ts`; tambahan di `task.ts`
(effort + peta poin) dan `capacity.ts` (kapasitas, cuti). Endpoint (prefix `/v1`):

- `GET /v1/workspaces/:workspaceId/calendar`, `PUT /v1/workspaces/:workspaceId/calendar`, `POST /v1/workspaces/:workspaceId/calendar/holidays`, `DELETE /v1/workspaces/:workspaceId/calendar/holidays/:holidayId`
- `GET /v1/me/capacity`, `PUT /v1/me/capacity`, `POST /v1/me/time-off`, `DELETE /v1/me/time-off/:timeOffId`, `GET /v1/users/:userId/capacity`, `PUT /v1/users/:userId/capacity`, `POST /v1/users/:userId/time-off`, `DELETE /v1/users/:userId/time-off/:timeOffId` (P4; daftar cuti ikut di respons kapasitas, hanya yang belum lewat; `AUTH-015`, `FLOW-012`). Kapasitas default Workspace lewat `PUT /v1/workspaces/:workspaceId/calendar` (`defaultWeeklyCapacityPoints`, opsional).
- `GET /v1/workspaces/:workspaceId/tasks/:taskId/blockers`, `POST /v1/workspaces/:workspaceId/tasks/:taskId/blockers`, `POST /v1/workspaces/:workspaceId/tasks/:taskId/blockers/:blockerId/resolve`; notifikasi tipe `blocker` ke PIC lewat outbox
- Effort lewat endpoint create/update Subtask yang sudah ada.

## Boundary notes

Terdampak: model/migrasi, modul `workspaces`, `tasks`, `capacity`, `notifications`, `ai` (Apply);
Web: Pengaturan Workspace, form Subtask, detail Subtask, profil. Tidak terdampak: alur status task,
gate QA/rilis, perhitungan bentrok `FLOW-007` (diganti di LEADER-PIPELINE-HUB, bukan di sini).

### Notifikasi

| Endpoint                                          | Operasi                                                 | Definisi route                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `DELETE /v1/notifications/:id`                    | Hapus satu notifikasi pengguna aktif.                   | [notificationRoutes.ts](../../../apps/api/src/modules/notifications/notificationRoutes.ts#L66) |
| `GET /v1/workspaces/:workspaceId/realtime-stream` | Buka stream SSE untuk diskusi dan notifikasi Workspace. | [realtimeRoutes.ts](../../../apps/api/src/modules/realtime/realtimeRoutes.ts#L12)              |
| `PATCH /v1/notifications/:id/read`                | Tandai satu notifikasi sudah dibaca.                    | [notificationRoutes.ts](../../../apps/api/src/modules/notifications/notificationRoutes.ts#L59) |
| `POST /v1/notifications/read-all`                 | Tandai semua notifikasi pengguna sudah dibaca.          | [notificationRoutes.ts](../../../apps/api/src/modules/notifications/notificationRoutes.ts#L38) |

### Status dan penyelesaian task

| Endpoint                                                  | Operasi                  | Definisi route                                                          |
| --------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------- |
| `PATCH /v1/workspaces/:workspaceId/tasks/:taskId/status`  | Ubah status task.        | [taskRoutes.ts](../../../apps/api/src/modules/tasks/taskRoutes.ts#L145) |
| `POST /v1/workspaces/:workspaceId/tasks/:taskId/complete` | Catat penyelesaian task. | [taskRoutes.ts](../../../apps/api/src/modules/tasks/taskRoutes.ts#L153) |

### Siklus hidup Workspace

| Endpoint                                   | Operasi                             | Definisi route                                                                        |
| ------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------- |
| `POST /v1/workspaces/:workspaceId/archive` | Arsipkan Workspace.                 | [workspaceRoutes.ts](../../../apps/api/src/modules/workspaces/workspaceRoutes.ts#L48) |
| `POST /v1/workspaces/:workspaceId/restore` | Pulihkan Workspace yang diarsipkan. | [workspaceRoutes.ts](../../../apps/api/src/modules/workspaces/workspaceRoutes.ts#L49) |
