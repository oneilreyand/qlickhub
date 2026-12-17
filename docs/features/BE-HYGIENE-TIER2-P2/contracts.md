# BE-HYGIENE-TIER2-P2 — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, TEST-001, AI-020

## Data and relations

- Tidak ada perubahan tabel, kolom, indeks, constraint, atau file migrasi PostgreSQL.
- Semua query Sequelize existing tetap membaca dan menulis entitas yang sama di workspace masing-masing tanpa perubahan audit trail.

## API and executable contract

- Tidak ada perubahan skema pada `packages/contracts/src` maupun payload respons/request endpoint HTTP.
- Pemensiunan alias internal `formatProblemDetails` di `apps/api/src/http/problemDetails.ts` tidak memengaruhi respons RFC 9457 (`toProblemDetail`, `sendProblemDetails`, `sendProblem`) yang dikirimkan oleh server Express ke client.

## Boundary notes

- Permukaan terdampak: implementasi internal backend pada `apps/api/src/policies/**`, `apps/api/src/http/**`, `apps/api/src/modules/**`, dan `apps/api/src/app.ts`.
- Permukaan tidak terdampak: `apps/web/**`, `packages/contracts/**`, migrasi database, konfigurasi env, serta perilaku autentikasi/RBAC efektif.
