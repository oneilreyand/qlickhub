# BE-HYGIENE-TIER2 — Authorization

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, AI-020

Tidak ada aturan otorisasi baru atau perubahan izin role. Tabel di bawah merangkum bahwa seluruh boundary eksisting tetap dipertahankan:

| Aksi                     | Role yang diizinkan                                                          | Workspace scope       | Perubahan                                                                             | Verifikasi                               |
| ------------------------ | ---------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| Read                     | Sesuai policy modul masing-masing                                            | Aktif, terautentikasi | Tidak ada (hanya memakai ulang `PLANNER_ROLES`/`isPlanner` dan `validateWorkspaceId`) | Suite policy & integrasi API             |
| Create / Update / Delete | Sesuai policy modul masing-masing (`PLANNER_ROLES` = `owner`, `admin`, `po`) | Aktif, terautentikasi | Tidak ada (literal diganti helper kanonik `isPlanner` / `PLANNER_ROLES`)              | Suite policy & integrasi API             |
| Workspace Archive Guard  | Semua mutasi pada Workspace arsip ditolak `409 WORKSPACE_ARCHIVED`           | Per Workspace         | Hanya format respons lewat `sendProblem`                                              | `workspaceArchiveApiIntegration.test.ts` |
