# TEST-CASE-LIST-REQUESTS — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, CONTRACT-001, QA-001

Tidak ada perubahan skema data atau migrasi.

| Item                                                            | Sebelum                      | Sesudah                                         |
| --------------------------------------------------------------- | ---------------------------- | ----------------------------------------------- |
| `GET /v1/workspaces/:workspaceId/tasks/:taskId/test-executions` | Test Case dan Run            | Ditambah `acceptanceCriterionIds` per Test Case |
| Tool MCP `get_task_test_executions`                             | Sama dengan endpoint di atas | Ikut membawa field yang sama                    |

Sumber: `TaskTestCaseExecutionSchema` di `packages/contracts/src/testManagement.ts`. Field-nya
opsional, jadi pemanggil lama tidak terpengaruh. Endpoint per revisi (`…/versions`,
`…/versions/:id/acceptance-criteria`) tidak berubah dan masih dipakai halaman ubah.
