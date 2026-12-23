# SINGLE-TEST-CASE-SOURCE — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** CONTRACT-001, DATA-005, QA-002

| Item                                                                                                       | Sebelum                   | Sesudah                                                                                                               |
| ---------------------------------------------------------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/workspaces/:workspaceId/requirements/:requirementId/test-cases`                                  | Membuat baris lama        | Dihapus (404)                                                                                                         |
| `PATCH …/requirements/:requirementId/test-cases/:testCaseId`, `PATCH …/requirement-test-cases/:testCaseId` | Mengubah status lama      | Dihapus (404)                                                                                                         |
| `GET …/requirements/:requirementId/test-cases`, `GET …/traceability`                                       | Membaca tabel lama        | Bentuk respons sama; isinya Test Case QA aktif dan status Run terakhir di Workspace; `executionDetails` selalu `null` |
| `GET …/tasks/:taskId/delivery-trace`, `GET …/delivery-trace-summary`                                       | Tabel lama + Test Case QA | Bentuk sama; hanya Test Case QA                                                                                       |
| Tool MCP `create_requirement_test_case`, `update_requirement_test_case`                                    | Owner/Admin/PO/QA         | Dihapus; QA memakai `create_test_case`                                                                                |
| `requirement_test_cases`                                                                                   | Ditulis API               | Tidak ditulis dan tidak dibaca laporan; tetap disimpan sebagai asal data dan pemeriksa penghapusan Requirement        |

`testCaseLinkBasis` tetap bernilai `legacy_requirement` supaya kontrak tidak berubah; artinya tautan
dihitung per Requirement, bukan per Acceptance Criterion.

## Phase 2

`PATCH /v1/workspaces/:workspaceId/test-cases/:testCaseId` dengan `status: active` menjawab 422 bila revisi
terbaru belum memetakan AC. Bentuk permintaan dan respons tidak berubah.

## Phase 3

- `POST …/test-cases/import/preview`, `…/google-sheet`, `…/row-requirement`, dan `…/commit` hanya untuk QA; peran lain 403.
- `POST …/test-cases` dan `create_test_case` selalu mengembalikan `status: draft`, juga dengan `qaSubtaskId`; `status` selain `draft` ditolak 403.
- `commit` dengan `mode: update` melaporkan baris yang ditolak aturan ubah di `errors`, dan baris tanpa perubahan di `skippedRows`.
- Bentuk permintaan dan respons tidak berubah.

## Migrasi

`20261223000112-move-late-requirement-test-cases-to-drafts` memindahkan setiap baris yang belum
tercatat di `legacy_requirement_test_case_migrations`. Tidak ada perubahan skema dan tidak ada
penghapusan. `down` sengaja kosong karena QA mungkin sudah menyunting drafnya.
