# QUICK — BE-DRY-CLEANUP-2 Pembersihan klon kecil, any, dan standarisasi iso() (Tier 1)

**Status:** Selesai
**WRA:** 4/16 — Ketersinggungan: 2 (lintas modul di `apps/api/src`), Validasi: 2 (PostgreSQL integration test + lint/typecheck/build); Kejelasan: 0, Lapisan: 0 (hanya API + penutupan status dokumen sebelumnya), Data/migrasi: 0, Authorization: 0, Shared contract: 0, Ketergantungan eksternal: 0.

## Problem

- Gejala: Pasca PR #224 dan #225 masih tersisa 3 klon intra-file (12–14 baris), 5 blok aktivitas berulang di `workspaceActivity.ts`, penggunaan `any` dan `as unknown as` pada model/service Tier 1, konversi tanggal manual `new Date(...).toISOString()`, serta status dokumen `BE-DRY-CLEANUP` & `BE-HYGIENE-TIER2` yang belum ditutup menjadi `Selesai`.
- Bukti: `releaseDecisionService.ts:830-873` vs `1000-1044`; `bugService.ts:243-255` vs `496-508`; `testManagementService.ts:726-736` vs `1567-1577`; `workspaceActivity.ts:40-183`; serta kemunculan `any`, `as unknown as`, dan `.toISOString()` pada modul Tier 1.
- Penyebab: Sisa refactor lanjutan dari Opsi B yang sengaja dipisahkan ke PR Tier 1 dan Tier 2 terpisah.

## Perubahan

- File/path: `docs/plans/quick/BE-DRY-CLEANUP-2.md`, `docs/plans/quick/BE-DRY-CLEANUP.md`, `docs/features/BE-HYGIENE-TIER2/{README,phases/PHASE-01,testing,release}.md`, `apps/api/src/utils/dateUtils.ts`, `apps/api/src/http/errorLog.ts`, `apps/api/src/db/models/{bug,qaDocument,requirement,taskCreationPermission,taskDocument,taskRequirement,testCaseImportRow,workspaceMember}.ts`, `apps/api/src/services/{realtimeEventBus,storageService}.ts`, dan modul Tier 1 (`attachments`, `bugs`, `capacity`, `featureSpecs`, `folders`, `leader/{flowMetrics,qualityBoard,teamReport}`, `meta`, `notifications/{notificationService,reliableNotificationOutboxService}`, `qaDocuments`, `realtime`, `releaseDecisions`, `requirements`, `tasks`, `testManagement`, `traceability`, `workQueue`, `workspaces/{workspacePermissions,roleTemplates,workingDays,workspaceActivity,workspaceLifecycle}`).
- Bukan scope: jalur Tier 2 (`policies/**`, `http/middleware/**`, `modules/auth/**`, `modules/mcp/**`, `app.ts`), pemensiunan `formatProblemDetails` + tesnya, serta `['owner', 'admin']` (`ADMIN_ROLES`) dikerjakan di PR 2 terpisah (`BE-HYGIENE-TIER2-P2`). Tidak ada perubahan perilaku bisnis, RBAC, shared contract, migrasi database, atau pelemahan test.

## Acceptance Criteria → bukti

| AC                                                                                                       | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                                             |
| -------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-1 Tidak ada regresi perilaku API atau persistensi                                                     | E2 / E3                         | `npm --prefix apps/api run test:integration` pada PostgreSQL disposable `qa_management_test`                                                     |
| AC-2 3 klon intra-file bersih, `any`/`as unknown as`/`.toISOString()` pada scope Tier 1 turun signifikan | E1 / E2                         | Audit AST/klon dan grep sebelum-sesudah                                                                                                          |
| AC-3 Lint, typecheck, build, docs, quality, dan SDLC gate lulus                                          | E2                              | `npm run validate`, `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, `npm --prefix apps/api run build` |
| AC-4 Dokumen BE-DRY-CLEANUP & BE-HYGIENE-TIER2 berstatus Selesai dan tidak ada test yang dilemahkan      | E1                              | `git diff --stat` (0 file test diubah)                                                                                                           |

## Approval Window

- Task / baseline: BE-DRY-CLEANUP-2 @ `75de06f0`
- Path yang diizinkan: file Tier 1 pada bagian Perubahan di atas serta Quick Card ini.
- Urutan aksi: edit → validate & test → commit → push branch `refactor/be-dry-cleanup-2` → PR → aktifkan auto-merge (tier 1)
- Masa berlaku dan stop condition: sesi ini; berhenti bila menyentuh path Tier 2, mengubah perilaku/RBAC/kontrak, atau memicu kegagalan test baru.

**Disetujui:** Owner (`oneilreyand`), 2026-12-17, pesan user: "opsi b" / "lanjut"

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `matchTier2` check (53 file berubah) — exit 0 — `Tier 2 matches: []`
  - `npm run validate` — exit 0 — `docs:check` (12/12 pass), `docsys:test` (25/25 pass, 4 skipped `# browser unavailable`), `docs:completeness` (0 gap baru), `env:examples:test` (5/5 pass), `env:examples:check` pass, `sdlc:test`, `migrations:prod:test`, `agent:policy:test` (22/22 pass), `tier:test` (5/5 pass), `theme:check` pass, `lint` (0 error, 15 pre-existing web warnings), `typecheck` (0 error)
  - `npm run quality:test` — exit 0 — 19/19 pass
  - `npm --prefix apps/api run build` — exit 0
  - `rm -rf apps/api/dist && npm --prefix apps/api run test:integration` — exit 0 — 886/886 pass, 0 fail, 0 skipped (189 suites) pada PostgreSQL `qa_management_test`
  - Audit AST/klon pasca-PR 1: clone pasangan tersisa turun menjadi 1 pasangan `model-to-model` 13 baris (`BugEvidenceLink` vs `TestResultEvidenceLink`), 0 klon logika antar-fungsi, `any` turun ke 23 kemunculan pada 6 file (22 di antaranya dijadwalkan di PR 2), 0 `TODO/FIXME/HACK`, 0 file produksi tidak terpakai
- PR dan tier: Tier 1 (`matchTier2` = `[]`), 0 file test diubah, disiapkan pada branch `refactor/be-dry-cleanup-2` dengan auto-merge.
- Gap: Tidak ada regresi pada scope Tier 1; item Tier 2 + `ADMIN_ROLES` + pemensiunan `formatProblemDetails` dilanjutkan di PR 2 (`BE-HYGIENE-TIER2-P2`).
