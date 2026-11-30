# E2E-BROWSER-COVERAGE — Data and API

**Applicable Policy IDs:** DATA-001, CONTRACT-001, TEST-001

## Data and relations

Factory test memakai `UserModel`, `WorkspaceModel`, `WorkspaceMemberModel`, Feature Spec, Task, Test Case, Test Run/Result, dan Bug yang sudah ada. Database dibuat dan dihapus oleh `apps/web/e2e/run.mjs` setelah migrasi Sequelize kanonikal. Fixture hanya berada dalam jalur test.

## API and executable contract

Browser memanggil interface terautentikasi yang ada. Test membaca balik `/v1/workspaces`, `/v1/workspaces/:id/folders`, dan `/v1/workspaces/:id/capacity/timeline`; spec lama membaca Feature Spec, Task, QA, Bug, dan release. Tidak ada endpoint atau schema baru.

## Boundary notes

Tidak ada panggilan DB dari frontend produksi. Assertion tidak menganggap fixture sebagai data Production.
