# WORK-MUTATION-ROLES — Contracts

**Status:** Menunggu persetujuan
**Applicable Policy IDs:** CONTRACT-001, DATA-007

| Item                                                             | Sebelum                                | Sesudah                                                                         |
| ---------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /v1/workspaces/:id/members/former-assignees`                | —                                      | Baru: `{ data: FormerAssignee[] }`, orang yang punya kerjaan tetapi tidak aktif |
| `GET /v1/me/member-access`                                       | Keanggotaan tanpa jumlah kerjaan       | Ditambah `openWorkCount`                                                        |
| `PATCH /v1/workspaces/:id/members/:userId`                       | `409` hanya untuk kerjaan Developer    | `409` untuk semua kerjaan terbuka bila perannya berubah                         |
| `POST /v1/workspaces/:id/members`                                | Memulihkan dengan peran apa pun        | `409` bila perannya berbeda dan masih ada kerjaan terbuka                       |
| `POST /v1/workspaces/:id/task-creation-permissions`              | `expiresAt` kosong berarti tanpa batas | Kosong berarti 30 hari; waktu lewat `400`                                       |
| `PATCH /v1/workspaces/:id/tasks/:taskId`, `/status`, `/complete` | —                                      | Penolakan baru sesuai [authorization.md](authorization.md)                      |

Bentuk jawaban lain tidak berubah, dan aturan yang sama berlaku untuk tool MCP karena memakai service yang
sama. Tanpa migrasi.
