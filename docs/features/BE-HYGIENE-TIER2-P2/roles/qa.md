# BE-HYGIENE-TIER2-P2 — QA Path

**Applicable Policy IDs:** DOC-005, TEST-001

## Inputs and preconditions

- Build API (`apps/api/dist`) bersih sebelum eksekusi `test:integration` pada database PostgreSQL disposable `qa_management_test`.

## Actions and evidence

- Memastikan test `apps/api/src/http/__tests__/problemDetails.test.ts` tetap memverifikasi `toProblemDetail` dan `sendProblemDetails` pasca pensiunnya alias `formatProblemDetails`.
- Memastikan seluruh suite otorisasi, policy, MCP, auth, leader, tasks, dan workspace lulus pada `npm --prefix apps/api run test:integration` tanpa regresi 403/200 atau kesalahan persistensi PostgreSQL.

## Outputs and handoff

- Matriks AC → bukti dan hasil audit AST/klon terdokumentasi di [testing.md](../testing.md).
