# BATCH-DELIVERY-TRACE — Tahap 4: Build Phase 01 — Batch Endpoint & Task Hub Hook

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
**Applicable Policy IDs:** AI-009, AI-013, AI-014, PERF-001, CONTRACT-001, AUTH-013

## Approval Window

- Baseline: `1c8d7044` (`origin/main` setelah PR #260 dan #262)
- Branch / worktree: `perf/batch-delivery-trace` (`.worktrees/wt-perf-p3-batch-trace`)
- Disetujui: Owner, 2026-12-21 ("ok lanjutkan")

## Log Perubahan

- `packages/contracts/src/traceability.ts`: schema & tipe batch summary.
- `apps/api/src/modules/traceability/traceabilityService.ts`: helper bersama `computeDeliveryTraceCounts`, `toDeliveryTraceTestStatus`, dan method batch `listWorkspaceDeliveryTraceSummaries`.
- `apps/api/src/modules/traceability/traceabilityController.ts` & `traceabilityRoutes.ts`: endpoint `GET /workspaces/:workspaceId/delivery-trace-summary`.
- `apps/web/src/lib/api/traceabilityService.ts` & `apps/web/src/lib/hooks/useDeliveryTraceSummaryMap.ts`: client & hook batch (100 ID per batch).
- `apps/web/src/components/ui/molecules/DeliveryTraceSignal.tsx`, `TaskCollection.tsx`, `TaskHubDashboardTemplate.tsx`: konsumsi `DeliveryTraceSummaryData` & hapus loop `forEach`.
- Tests: `deliveryTraceSummaryBatchApiIntegration.test.ts`, `useDeliveryTraceSummaryMap.test.ts`, `TaskHubDashboardTemplate.test.tsx`.
