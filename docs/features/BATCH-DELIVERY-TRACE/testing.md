# BATCH-DELIVERY-TRACE — Tahap 5: Test & Review

**Status:** Berjalan
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, PERF-001

## AC → Bukti

| AC                                      | Level | Hasil Teramati (`wt-perf-p3-batch-trace`, baseline `1c8d7044`)                                                                                                         |
| --------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 Batch request di Task Hub          | E2    | Vitest `TaskHubDashboardTemplate.test.tsx` (4/4) & `useDeliveryTraceSummaryMap.test.ts` (3/3) pass — 1 call batch untuk 2 Feature, 0 call `getParentTaskDeliveryTrace` |
| AC-2 Paritas `structural` & `execution` | E3    | `deliveryTraceSummaryBatchApiIntegration.test.js` pass (PostgreSQL 16 disposable, 93 migrasi)                                                                          |
| AC-3 Query SQL konstan                  | E3    | `captureSql`: jumlah `SELECT` untuk 1 Feature === 5 Feature (pass)                                                                                                     |
| AC-4 `AUTH-013` & isolasi               | E3    | `dev` mendapat `ok` hanya pada Feature dalam scope dan `forbidden` (`null`) pada Feature lain & UUID asing; `support` & `outsider` → `403`                             |
| AC-5 Validasi query 400                 | E3    | Query kosong, UUID tidak valid, dan 101 ID → `400`                                                                                                                     |
| AC-6 State UI                           | E2    | `DeliveryTraceSignal.test.tsx` (3/3), `TaskCollection.test.tsx` (10/10), `npm run build:web` (`✓ built in 7.83s`)                                                      |

## Ringkasan Perintah

- `npm --prefix packages/contracts run build && npm --prefix apps/api run build` — exit 0.
- 4 suite integrasi traceability (PostgreSQL 16 disposable `qlickhub_perf_p3_test_20261221`, 93 migrasi, DB dihapus otomatis saat keluar) — exit 0 — **13/13 pass, 0 fail, 0 skip**.
- Vitest fokus (4 file) — exit 0 — **20/20 pass, 0 fail, 0 skip**.
- `npm run build:web` — exit 0 — `✓ built in 7.83s`.
- `npm run docs:check` (12/12) & `npm run docs:completeness` (**0 gap baru**, 67 gap baseline lama).

## Gap

- Verifikasi **E4** di tab Network browser Production (`1` request `/delivery-trace-summary` saat membuka Task Hub) dilakukan setelah PR ter-merge & ter-deploy.
- CI GitHub penuh & review G5 masih menunggu eksekusi PR.
