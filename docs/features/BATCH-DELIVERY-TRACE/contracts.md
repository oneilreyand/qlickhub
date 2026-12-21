# BATCH-DELIVERY-TRACE — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, DOC-006, CONTRACT-001, DATA-001, DATA-006, PERF-001

## Data and relations

Tidak ada tabel, kolom, atau migrasi baru. Endpoint membaca tabel yang sudah ada (`tasks`, `task_requirements`, `requirements`, `requirement_test_cases`, `test_case_requirements`, `test_cases`, `test_runs`, `test_results`) dalam cakupan `workspaceId` dengan query ter-batch.

## API endpoint

- `GET /workspaces/:workspaceId/delivery-trace-summary?featureTaskIds=<uuid,...>`
  - Didaftarkan di `apps/api/src/modules/traceability/traceabilityRoutes.ts`.
  - Query: `ListWorkspaceDeliveryTraceSummariesQuerySchema` (1–100 UUID).
  - Response `200`: `{ summaries: WorkspaceDeliveryTraceSummaries }`.
  - Response `400`: input query kosong, UUID tidak valid, atau lebih dari 100 ID.
  - Response `401` / `403`: belum terautentikasi, bukan anggota aktif, atau peran `support`.

## Shared contract

Didefinisikan satu kali di `packages/contracts/src/traceability.ts`:

- `DeliveryTraceSummaryDataSchema`
- `ListWorkspaceDeliveryTraceSummariesQuerySchema`
- `FeatureDeliveryTraceSummaryStatusSchema`
- `FeatureDeliveryTraceSummaryItemSchema`
- `WorkspaceDeliveryTraceSummariesSchema`

Endpoint tunggal `GET /workspaces/:workspaceId/tasks/:taskId/delivery-trace` tetap dipertahankan tanpa perubahan kontrak.
