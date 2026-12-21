# BATCH-DELIVERY-TRACE — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner, 2026-12-21 ("ok lanjutkan")
**Applicable Policy IDs:** SDLC-001, PERF-001, DATA-006

## Masalah

`TaskHubDashboardTemplate` memuat jejak delivery dengan loop `workspaceTasks.forEach(...)` yang mengirim satu HTTP request `GET /workspaces/:workspaceId/tasks/:taskId/delivery-trace` per Feature. Pada Workspace dengan 30 Feature, satu pembukaan Task Hub memicu 30+ request paralel dan ~240 query DB, menghabiskan kuota rate limit (`100 req / 5 menit`) dan memperlambat tampilan saat jaringan mengalami latensi atau packet loss.

## Bukti

- Inspeksi `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx:216-283` dan `apps/web/src/components/ui/molecules/DeliveryTraceSignal.tsx:67-120` (baris Task Hub hanya memakai 6 field ringkasan `structural` dan `execution`).
- Kelanjutan audit performa 2026-12-21 (`PROD-LATENCY-FOLLOWUP`).

## Dampak & Metrik Sukses

- Menurunkan jumlah HTTP request jejak delivery di Task Hub dari `N` → `1` (batch maksimal 100 Feature per request).
- Jumlah query SQL `SELECT` konstan untuk 1 maupun `N` Feature (terbukti lewat `captureSql`).
- Paritas nilai 100% terhadap `GET /workspaces/:workspaceId/tasks/:taskId/delivery-trace` dan tanpa kebocoran `AUTH-013`.
