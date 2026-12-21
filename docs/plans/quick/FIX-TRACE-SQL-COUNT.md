# QUICK — FIX-TRACE-SQL-COUNT Perbaiki filter SELECT pada tes batch delivery trace

**Status:** Disetujui
**WRA:** 1/16 — hanya menyentuh 1 file tes integrasi tanpa perubahan kode produksi, skema, atau kontrak (kompleksitas rendah, blast radius terbatas).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: assertion jumlah query konstan di `apps/api/src/modules/traceability/__tests__/deliveryTraceSummaryBatchApiIntegration.test.ts` berisiko lolos secara kosong (`0 === 0`).
- Bukti: `deliveryTraceSummaryBatchApiIntegration.test.ts:402-413` memakai `sql.trimStart().startsWith('SELECT')` tanpa melepas prefix log Sequelize `Executing (default): `, sedangkan pada `authenticateQueryCount.test.ts` (PR #265) pola yang sama sebelumnya menghasilkan `0` match sebelum prefix dilepas.
- Penyebab: `captureSql` mencatat string mentah logger Sequelize yang diawali `Executing (<label>): `. Pemanggil `captureSql` lain (`leaderApiIntegration.test.ts`, `notificationApiIntegration.test.ts`) memakai regex `FROM "..."` sehingga tidak terdampak; `authenticateQueryCount.test.ts` sudah melepas prefix tersebut.

## Perubahan

- File/path: `apps/api/src/modules/traceability/__tests__/deliveryTraceSummaryBatchApiIntegration.test.ts`, `docs/plans/quick/FIX-TRACE-SQL-COUNT.md`.
- Bukan scope: kode produksi (`traceabilityService.ts`), `captureSql.ts`, dan `authenticateQueryCount.test.ts` (jalur Tier 2).

## Acceptance Criteria → bukti

| AC                                                                        | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 Filter `SELECT` melepas prefix `Executing (...): ` dan memaksa `> 0` | E3                              | `node --test apps/api/dist/modules/traceability/__tests__/deliveryTraceSummaryBatchApiIntegration.test.js` pada PostgreSQL 16 lokal disposable |
| AC-2 Tes integrasi batch delivery trace tetap lulus tanpa regresi (`4/4`) | E3                              | Sama dengan di atas + `npm run lint` + `npm run typecheck:api`                                                                                 |

## Approval Window

- Task / baseline: FIX-TRACE-SQL-COUNT @ `32adb06e`
- Path yang diizinkan: `apps/api/src/modules/traceability/__tests__/deliveryTraceSummaryBatchApiIntegration.test.ts`, `docs/plans/quick/FIX-TRACE-SQL-COUNT.md`
- Urutan aksi: edit → test → commit → PR → auto-merge (tier 1)
- Masa berlaku dan stop condition: selesai setelah PR Tier 1 dibuka dengan auto-merge aktif; berhenti bila muncul kegagalan tes atau perubahan di luar path yang diizinkan.

**Disetujui:** Owner, 2026-12-21 ("ok kerjakan")

## Hasil

- `npm --prefix packages/contracts run build && npm --prefix apps/api run build` — exit 0.
- `NODE_ENV=test ... node --test apps/api/dist/modules/traceability/__tests__/deliveryTraceSummaryBatchApiIntegration.test.js` (PostgreSQL 16 disposable `qlickhub_fix_trace_sql_count_20261221`, dimigrasi via `db:migrate:test`, dihapus otomatis pada `EXIT`) — exit 0 — `4 tests, 1 suite, 4 pass, 0 fail, 0 skip` (`12,306.47 ms`).
- `npm run lint` — exit 0 — `0 errors, 15 warnings` (seluruh warning pre-existing di `apps/web/src`, 0 di file yang diubah).
- `npm run typecheck:api` — exit 0.
- PR dan tier: branch `test/fix-batch-trace-sql-count` (Tier 1, auto-merge `SQUASH`; tautan PR dicatat pada deskripsi PR & laporan akhir).
- Gap: tidak ada perubahan kode produksi atau produksi yang perlu diuji ulang; CI `verify` akan menjalankan suite penuh.
