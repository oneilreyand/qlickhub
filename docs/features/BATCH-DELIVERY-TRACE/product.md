# BATCH-DELIVERY-TRACE — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner, 2026-12-21 ("ok lanjutkan")
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, SDLC-001, PERF-001, AUTH-013, CONTRACT-001

## Requirement & Acceptance Criteria

- **AC-1 (Batch Request):** Task Hub memanggil satu request `GET /workspaces/:workspaceId/delivery-trace-summary?featureTaskIds=...` (maksimal 100 UUID per batch) dan tidak lagi memanggil `getParentTaskDeliveryTrace` per baris.
- **AC-2 (Paritas Nilai):** Field `structural` dan `execution` pada setiap item `status: 'ok'` identik dengan hasil endpoint tunggal `GET /workspaces/:workspaceId/tasks/:taskId/delivery-trace` (termasuk test case legacy, test case versioned aktif, status `blocked` → `failed`, dan Feature kosong).
- **AC-3 (Query Konstan):** Jumlah query SQL `SELECT` untuk 1 Feature sama dengan untuk 5 Feature dalam satu Workspace.
- **AC-4 (AUTH-013 & Isolasi):** Aktor `dev`/`qa` menerima `status: 'forbidden'` dengan `structural: null` dan `execution: null` untuk Feature di luar scope maupun UUID tak dikenal; `support` dan non-member ditolak HTTP `403`.
- **AC-5 (Validasi Input):** Query kosong, UUID tidak valid, atau >100 ID ditolak HTTP `400`.
- **AC-6 (State UI):** `DeliveryTraceSignal` tetap menangani loading, ok, permission-denied (`Jejak dibatasi`), dan error/not-found (`Jejak tidak tersedia`) tanpa perubahan visual atau token desain.
