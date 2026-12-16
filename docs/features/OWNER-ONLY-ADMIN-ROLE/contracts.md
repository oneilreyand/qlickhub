# OWNER-ONLY-ADMIN-ROLE — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** CONTRACT-001

| Item                                       | Sebelum                                                   | Sesudah                                                                |
| ------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| `PATCH /v1/workspaces/:id/members/:userId` | Owner/Admin mengubah peran apa pun kecuali Owner          | `403` bila non-Owner mengubah Admin atau memberi Admin                 |
| `POST /v1/workspaces/:id/members`          | Owner/Admin mengundang dengan peran apa pun kecuali Owner | `403` bila non-Owner memberi Admin di salah satu Workspace tujuan      |
| `POST /v1/me/member-access/import`         | Baris Admin valid                                         | Baris Admin `invalid` bagi non-Owner Workspace itu; commit melewatinya |
| Skema `packages/contracts`                 | —                                                         | Tidak berubah                                                          |
| Data / migrasi                             | —                                                         | Tidak ada                                                              |
