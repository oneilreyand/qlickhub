# QUICK — BE-DRY-CLEANUP Pembersihan duplikasi, helper bersama, dan export berlebih (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 2 (lintas modul di `apps/api/src`), Validasi: 2 (PostgreSQL integration test + lint/typecheck/build); Kejelasan: 0, Lapisan: 0 (hanya API), Data/migrasi: 0, Authorization: 0, Shared contract: 0, Ketergantungan eksternal: 0.

## Problem

- Gejala: Audit statis pada `apps/api/src` menemukan fungsi formatter/query/helper yang diduplikasi lintas maupun di dalam file, utilitas kanonik (`iso()`, `addDays`, `sendProblemDetails()`) yang belum dipakai konsisten, `capacityController.ts` melewatkan `logServerError()`, serta sejumlah `export` internal-only yang tidak dipakai di luar file asalnya.
- Bukti: `traceabilityService.ts:127-160,212-226` menyalin formatter dari `requirementService.ts:37-70` & `qaDocumentService.ts:33-47`; `bugService.ts:128-150` menyalin `formatRun` dari `testManagementService.ts:454-475`; `testManagementService.ts:1400-1525` mengulang blok revisi `TestCaseVersionModel` 3×; `releaseDecisionService.ts:335-370,646-680` mengulang query penerima notifikasi; `storageService.ts:212-258` menyalin `findWorkspaceFolderId` di `getWorkspaceFolderId`; `taskBlockers.ts:43` & `taskRelations.ts:111` mengulang `requireTask`; `qaAssuranceRollout.ts:23` & `workCalendar.ts:18` mengulang `requireWorkspace`; `taskDiscussionService.ts:22-75` menduplikasi `formatComment`; `capacityController.ts` & `problemDetails.ts` punya duplikasi error handling; `iso()` dideklarasikan ulang di 3 service dan `addDays` di 3 file.
- Penyebab: Ekspansi modul secara bertahap tanpa mengekstrak helper bersama dan tanpa pemeriksaan otomatis unused export / clone lintas file.

## Perubahan

- File/path: `docs/plans/quick/BE-DRY-CLEANUP.md`, `apps/api/src/utils/dateUtils.ts`, `apps/api/src/utils/validation.ts`, `apps/api/src/modules/testManagement/testRunFormatter.ts`, `apps/api/src/http/problemDetails.ts`, `apps/api/src/http/errorLog.ts`, `apps/api/src/db/models/associations.ts`, `apps/api/src/db/repositories/workspaceMemberRepository.ts`, `apps/api/src/services/storageService.ts`, `apps/api/src/jobs/notificationOutboxWorker.ts`, `apps/api/src/jobs/notificationOutboxAdmin.ts`, dan file Tier 1 di `apps/api/src/modules/{attachments,bugs,capacity,featureReadiness,featureSpecs,folders,leader,meta,myWork,notifications,qaDocuments,qrisSandbox,releaseDecisions,requirements,tasks,testManagement,tickets,traceability,workQueue,workspaces}/**`.
- Bukan scope: jalur Tier 2 (`policies/**`, `modules/mcp/**`, `modules/auth/**`, `http/middleware/**`, `app.ts`, `config/env.ts`, `package.json`, `eslint.config.mjs`) ditangani pada Slice 2 terpisah (`BE-HYGIENE-TIER2`); tidak ada perubahan perilaku bisnis, RBAC, shared contract, migrasi database, atau pelemahan test. Test seams (`setErrorLogSink`, `setFeatureSpecAiClient`, `createMetaRoutes`, dll.) dan interface `*Attributes` model Sequelize dipertahankan.

## Acceptance Criteria → bukti

| AC                                                                 | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 Tidak ada regresi perilaku API, RBAC, atau persistensi        | E2 / E3                         | `npm --prefix packages/contracts run build && npm --prefix apps/api run test:integration` pada PostgreSQL disposable `qa_management_test` |
| AC-2 Duplikasi dan export internal-only dalam scope Slice 1 bersih | E1 / E2                         | Review `git diff` dan jalankan ulang pemeriksaan AST/grep pada simbol target                                                              |
| AC-3 Lint, typecheck, build, docs, dan SDLC gate lulus             | E2                              | `npm run validate`, `npm --prefix apps/api run build`, `npm run sdlc:check -- --base origin/main`                                         |
| AC-4 Tidak ada test yang dihapus, dilemahkan, atau di-skip         | E1                              | Inspeksi `git diff --stat` (hanya kode produksi Tier 1 dan Quick Card ini)                                                                |

## Approval Window

- Task / baseline: BE-DRY-CLEANUP @ `91211b78`
- Path yang diizinkan: daftar Tier 1 pada bagian Perubahan di atas serta Quick Card ini.
- Urutan aksi: edit → test & validate → commit → push branch `refactor/be-dry-cleanup` → PR → aktifkan auto-merge (tier 1)
- Masa berlaku dan stop condition: sesi ini; berhenti bila ada kegagalan test yang memerlukan perubahan perilaku, perubahan RBAC/kontrak, atau kebutuhan menyentuh path Tier 2.

**Disetujui:** Owner (`oneilreyand`), 2026-12-17, pesan user: "jalankan semua"

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --prefix packages/contracts run build` — exit 0
  - `npm run validate` — exit 0 (`docs:check` 12/12 pass, `docsys:test` 25 pass / 0 fail / 4 skip browser unavailable, `docs:completeness` 0 gap baru, `eslint` 0 error / 15 warning FE eksisting, `typecheck` contracts+api+web 0 error)
  - `npm --prefix apps/api run build` — exit 0
  - `npm --prefix apps/api run db:migrate:test` — exit 0 (menerapkan migrasi tertunda `20261217000109-add-qa-kpi-scope-and-critical-risk.cjs` pada PostgreSQL lokal `qa_management_test`)
  - `npm --prefix apps/api run test:integration` — exit 1 (885 pass / 3 fail / 0 skip; seluruh 3 kegagalan adalah artefak lokal eksisting di luar scope Slice 1: 2 file `.js` usang di `apps/api/dist/modules/ai/__tests__/` yang sudah tidak ada di `src/`, dan tabel `requirement_code_renames` tertinggal di DB lokal `qa_management_test`)
  - Delta audit AST/klon: unused/internal-only exported values 59 → 10 (sisa di path Tier 2), exact duplicate function bodies 6 → 1 (`validateWorkspaceId` untuk Slice 2), logic code clones 14 → 4, explicit `any` 91 → 72, definisi regex UUID 11 → 5, inline `problem+json` 16 → 10.
- PR dan tier: Tier 1 (`matchTier2` menghasilkan 0 file cocok); branch `refactor/be-dry-cleanup`, **PR #224** (`MERGED` ke `main` pada `2026-12-17T08:38:27Z`, commit `23a68066`).
- Gap: 3 kegagalan lokal pra-eksisting di `qa_management_test` / `dist` lokal dicatat di atas (CI `verify` pada GitHub lulus penuh); item jalur Tier 2 diselesaikan pada `BE-HYGIENE-TIER2` (PR #225).
