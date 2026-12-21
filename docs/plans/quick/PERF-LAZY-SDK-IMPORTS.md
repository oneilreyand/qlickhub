# QUICK — PERF-LAZY-SDK-IMPORTS Lazy-import googleapis dan firebase-admin saat startup API

**Status:** Disetujui
**WRA:** 3/16 — ketersinggungan 1 (dua service internal: `storageService`, `fcmService`), validasi 2 (perlu rebuild, test regresi import graph, benchmark cold-start, dan tes integrasi notifikasi/attachment bila tersedia). Satu layer (API), tanpa perubahan shared contract, data/migrasi, authorization, atau release gate.

## Problem

- Gejala: Cold-start API serverless lambat karena SDK cloud berat di-load dan diinisialisasi secara sinkron sebelum request pertama diproses.
- Bukti: Benchmark lokal 2026-12-21 atas `import('./apps/api/dist/http/vercelHandler.js')` (saat beban CPU mesin rendah) menunjukkan **`3,927.7 ms`** (`createVercelHandler()` hanya `1.3 ms`). Breakdown import: `googleapis` **`663.5 ms`**, `express` `616.5 ms`, `sequelize`+`pg`+model `~296 ms`, `@modelcontextprotocol/server` `165.0 ms`, `oidc-provider` `141.7 ms`. Selain itu, `FcmService.constructor()` di `apps/api/src/services/fcmService.ts:65-68` memanggil `initializeFirebaseAdmin()` secara sinkron saat modul di-import.
- Penyebab: `apps/api/src/services/storageService.ts:5` meng-import `googleapis` di top-level, dan `apps/api/src/services/fcmService.ts:1-2` meng-import `firebase-admin/app` & `firebase-admin/messaging` di top-level serta menginisialisasi Firebase saat load modul.

## Perubahan

- File/path: `apps/api/src/services/storageService.ts`, `apps/api/src/services/fcmService.ts`, `apps/api/src/services/__tests__/lazySdkImports.test.ts`, `docs/plans/quick/PERF-LAZY-SDK-IMPORTS.md`.
- Bukan scope: `vercel.json` (PR P1 terpisah), `authenticate.ts` (P4), endpoint batch traceability (P3), polling/SSE/bundle frontend (P5), `express`/`sequelize`/`oidc-provider`/`@modelcontextprotocol/server`, dan `TODO.md` (menghindari konflik dengan working tree lokal).

## Acceptance Criteria → bukti

| AC                                                                                                                                                                            | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| AC-1: Meng-import `vercelHandler.js` tidak memuat `googleapis` maupun `firebase-admin`, dan tidak menjalankan init Firebase sinkron                                           | E2                              | `node --test dist/services/__tests__/lazySdkImports.test.js`        |
| AC-2: Validasi env Google Drive (`GOOGLE_DRIVE_ROOT_FOLDER_ID` & JSON service account) tetap fail-fast saat adapter dibangun tanpa memuat `googleapis` sampai operasi pertama | E2                              | `lazySdkImports.test.js` (test 2 & 3)                               |
| AC-3: Perbandingan benchmark import sebelum vs sesudah dicatat jujur bersama kondisi beban CPU                                                                                | E2                              | Script `node` 5× run import `vercelHandler.js` sebelum & sesudah    |
| AC-4: Lint, typecheck, docs governance, dan SDLC check lulus tanpa regresi                                                                                                    | E2                              | `npm run validate && node scripts/checkSdlc.mjs --base origin/main` |

## Approval Window

- Task / baseline: `PERF-LAZY-SDK-IMPORTS` (bagian dari `PROD-LATENCY-FOLLOWUP`) @ `ba5a39c2`
- Path yang diizinkan: `apps/api/src/services/storageService.ts`, `apps/api/src/services/fcmService.ts`, `apps/api/src/services/__tests__/lazySdkImports.test.ts`, `docs/plans/quick/PERF-LAZY-SDK-IMPORTS.md`
- Urutan aksi: edit → build → test → benchmark → validate → commit → push branch → PR Tier 1 dengan auto-merge (`AI-020`)
- Masa berlaku dan stop condition: sampai PR dibuka; tidak ada push ke `main`, tidak ada dependency/migrasi baru.

**Disetujui:** Owner, 2026-12-21, "ok jalankan" di chat untuk rekomendasi Batch 1 (P1 + P2).

## Hasil

- Benchmark cold-start lokal (`import('./apps/api/dist/http/vercelHandler.js')`, Node `v24.15.0`, baseline `ba5a39c2`):
  - **Sebelum perubahan** (5× run saat beban CPU tinggi, log mencetak `ℹ️ Firebase Admin SDK initialized with project ID: ndeks-fcm` tiap run): `9,715.3` – `26,568.4 ms` (median **`14,047.6 ms`**). Pengukuran tunggal saat CPU rendah (`287f803c`): **`3,927.7 ms`** (`googleapis`: `663.5 ms`, `firebase-admin`: `42.2 ms`).
  - **Sesudah perubahan** (5× run, `load avg 10.62`, **tanpa** log init Firebase): `2,575.0` – `3,870.6 ms` (median **`2,980.7 ms`**; `initMs` `4.5` – `15.0 ms`).
  - **Biaya import yang dihindari pada mesin & beban yang sama** (5× run terisolasi, `load avg 11.49`): `googleapis` `1,529.3` – `2,899.0 ms` (median **`1,757.1 ms`**) + `firebase-admin/app` & `firebase-admin/messaging` `63.0` – `192.1 ms` (median **`108.7 ms`**) = median total **`1,853.2 ms`** terhindari pada cold-start endpoint yang tidak menyentuh Drive/FCM.
- Pengujian (PostgreSQL 16 disposable lokal `qlickhub_perf_p2_test_20261221` / `qlickhub_perf_p2_retest_20261221`, 93 migrasi kanonikal diterapkan bersih dan DB dihapus otomatis saat keluar):
  - `node --test apps/api/dist/services/__tests__/lazySdkImports.test.js` — exit 0 — **3/3 pass, 0 skip**.
  - Run gabungan (`lazySdkImports` + `attachmentApiIntegration` + `notificationApiIntegration`) — exit 1 — **27/28 pass, 1 fail** (`notificationApiIntegration`: `persists status update notification to assignee when owner updates status`, test hanya menunggu `setTimeout(r, 60)` saat beban CPU paralel tinggi).
  - Run ulang standalone `notificationApiIntegration.test.js` (DB disposable bersih) — exit 0 — **18/18 pass, 0 skip** (tanpa log init Firebase).
  - `npm run docs:check && npm run docs:completeness && npm run lint && npm run typecheck:api` — exit 0 — docs 12/12, 0 gap baru, lint 0 error (15 warning lama), API typecheck lulus.
- PR dan tier: Tier 1 (`storageService.ts`, `fcmService.ts`, test, Quick Card).
- Gap: Pengukuran cold-start nyata di Vercel Production (`hnd1`) serta uji kirim FCM/Drive nyata dengan kredensial Production belum dilakukan (tidak tersedia di lingkungan lokal). Run CI penuh akan menjalankan seluruh suite API/web/contracts.
