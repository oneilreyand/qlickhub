# E2E-BROWSER-COVERAGE — Authorization Matrix

**Applicable Policy IDs:** AUTH-001, AUTH-002, TEST-001

| Aksi yang diuji      | Owner/Admin          | PO                | Developer         | QA                | Bukti                                                    |
| -------------------- | -------------------- | ----------------- | ----------------- | ----------------- | -------------------------------------------------------- |
| Baca Workspace aktif | sesuai membership    | sesuai membership | sesuai membership | sesuai membership | API terautentikasi                                       |
| Kelola folder        | boleh                | boleh             | ditolak           | ditolak           | `browser-coverage-folders-reports.spec.ts`, readback 403 |
| Buat Workspace       | sesuai policy global | boleh             | ditolak           | ditolak           | B02/B03; penolakan Developer masih gap                   |
| QA execution         | sesuai assignment    | sesuai assignment | read-only         | assignee saja     | `qa-page-work.spec.ts`, `qa-role-isolation.spec.ts`      |
| Release decision     | sesuai policy        | PO                | ditolak           | ditolak           | `e2e-sdlc-flow.spec.ts`; denial khusus masih gap         |

Sumber kanonis role dan policy: `docs/1_ARCHITECTURE.md`, `docs/2_WORKFLOW_AND_ROLES.md`; test harus menguji backend, bukan hanya menyembunyikan tombol.
