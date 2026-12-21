# BATCH-DELIVERY-TRACE — Feature Overview

**Status:** Active
**Owner:** Product & Engineering
**Last reviewed:** 2026-12-21
**Applicable Policy IDs:** DOC-005, DOC-006, SDLC-001, SDLC-002, PERF-001, DATA-001, DATA-006, CONTRACT-001, AUTH-001, AUTH-002, AUTH-013, AUTH-017, TEST-001, UI-001, UI-002, AI-009, AI-020

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status      | Gerbang         | Disetujui oleh / tanggal    | Catatan                                   |
| ----------------- | -------------------------------------------------------------------------------------- | ----------- | --------------- | --------------------------- | ----------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui   | G0              | Owner / 2026-12-21          | "ok lanjutkan" (P3 dari rencana performa) |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui   | G1              | Owner / 2026-12-21          | ADR: Tidak perlu — tanpa perubahan policy |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui   | G2              | Owner / 2026-12-21          | UI identik, batch endpoint additive       |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui   | G3              | Owner / 2026-12-21          | Jalur: Standar (WRA 6/16)                 |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui   | bagian G2       | Owner / 2026-12-21          | Endpoint batch & aturan AUTH-013          |
| 4 Build           | [phases/PHASE-01.md](phases/PHASE-01.md)                                               | Selesai     | dalam window G3 | Owner / 2026-12-21          | Branch `perf/batch-delivery-trace`        |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft       | G5              | Menunggu CI / verifikasi E3 | Verifikasi lokal dijalankan               |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai | G6              | —                           | Tier 1 (`AI-020`)                         |

## 1. Tujuan dan Pengguna

Mengganti fan-out `N` HTTP request `GET /delivery-trace` di Task Hub dengan satu endpoint batch ringkasan (`/workspaces/:workspaceId/delivery-trace-summary`) agar halaman cepat, hemat query database, dan tidak memakan kuota rate limit. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Lihat daftar Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  UI[Task Hub Web] -->|1 batch GET featureTaskIds| API[Express API]
  API -->|AUTH-001 / AUTH-017| MEM[Workspace Membership]
  API -->|AUTH-013 dev/qa| ACL[readableFeatureIdsForActor]
  API -->|Bounded SQL batch| DB[(PostgreSQL)]
  API -->|structural + execution summary| UI
```

| Pembaca       | Baca berikutnya                              | Output / handoff                       |
| ------------- | -------------------------------------------- | -------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Melihat seluruh ringkasan di Workspace |
| PO            | [roles/po.md](roles/po.md)                   | Melihat seluruh ringkasan di Workspace |
| Developer     | [roles/developer.md](roles/developer.md)     | Hanya Feature sesuai `AUTH-013`        |
| QA            | [roles/qa.md](roles/qa.md)                   | Hanya Feature sesuai `AUTH-013`        |

## 4. Data dan Relasi

Tidak ada perubahan skema/migrasi. Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md) dan `packages/contracts/src/traceability.ts`.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Lihat [product.md](product.md). Perilaku visual Task Hub tetap memakai `DeliveryTraceSignal`.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md) dan [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`PROD-LATENCY-FOLLOWUP → BATCH-DELIVERY-TRACE → problem.md → solution.md → product.md → breakdown.md → PHASE-01.md → contracts/API/Web → PostgreSQL & Vitest → PR Tier 1`
