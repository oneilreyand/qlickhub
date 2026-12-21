# BATCH-DELIVERY-TRACE — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner, 2026-12-21 ("ok lanjutkan")
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, PERF-001, TEST-001

## WRA — Phase 01 (6/16, Jalur Standar)

- Lapisan terdampak: 2 (contracts + API + web, terkelompok dalam satu vertical slice kecil) → 2
- Authorization: 1 (memakai ulang `readableFeatureIdsForActor` untuk `AUTH-013`)
- Shared contract: 1 (additive, backward-compatible)
- Ketersinggungan: 1 (`traceability` & `TaskHubDashboardTemplate`)
- Validasi: 1 (integrasi PostgreSQL `captureSql` + Vitest)

## Phase 01 — Batch Endpoint & Integrasi Task Hub

- **BE:** Tambah schema di `packages/contracts/src/traceability.ts`, helper bersama `computeDeliveryTraceCounts` & `listWorkspaceDeliveryTraceSummaries` di `traceabilityService.ts`, controller & route `GET /workspaces/:workspaceId/delivery-trace-summary`.
- **FE:** Tambah `traceabilityService.listWorkspaceDeliveryTraceSummaries`, hook `useDeliveryTraceSummaryMap`, perluas tipe prop `DeliveryTraceSignal` / `TaskCollection`, dan ganti loop `forEach` di `TaskHubDashboardTemplate.tsx`.
- **QA:** Tes integrasi PostgreSQL (`deliveryTraceSummaryBatchApiIntegration.test.ts`), tes hook (`useDeliveryTraceSummaryMap.test.ts`), dan tes regresi `TaskHubDashboardTemplate.test.tsx`.
- **Stop condition:** Tanpa migrasi DB, tanpa dependency baru, tanpa mengubah endpoint lama `delivery-trace`.
