# BE-HYGIENE-TIER2-P2 — Tahap 4: Build Phase 01 — Konsolidasi ADMIN_ROLES, Hygiene Tier 2 & Retire formatProblemDetails

**Status:** Selesai
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-2.1, AC-3.1, AC-4.1
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | BE-HYGIENE-TIER2-P2 (P1)                                                                                                                      |
| Branch / baseline commit         | `refactor/be-hygiene-tier2-p2` @ `75de06f0`                                                                                                   |
| File/path yang diizinkan         | `docs/features/BE-HYGIENE-TIER2-P2/**`, `docs/features/FEATURE_CATALOG.md`, `apps/api/src/{policies,http,modules,app.ts}` sesuai Breakdown P1 |
| Urutan aksi yang diizinkan       | dokumentasi SDLC → edit → validate & integration test → commit → push branch → PR Tier 2 → auto-merge tunggu `owner-approved`                 |
| Pemeriksaan yang akan dijalankan | `npm run validate`, `quality:test`, `quality:check`, `sdlc:check`, `apps/api run build`, `test:integration`, `checkTier`                      |
| Risiko & recovery                | Perubahan jalur Tier 2 (`policies/`, `http/middleware/`, `auth/`, `mcp/`, `app.ts`) tanpa ubah perilaku; rollback 1 commit/PR                 |
| Masa berlaku                     | sampai PR 2 (`BE-HYGIENE-TIER2-P2`) dibuat pada sesi 2026-12-17                                                                               |
| Disetujui                        | Owner (`oneilreyand`), 2026-12-17, pesan user "opsi b" / "lanjut"                                                                             |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                                                                                               | Ringkasan                                                                     | Commit     |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- |
| P1-BE-1 | `policies/{shared,workspacePolicy,releaseDecisionPolicy,featureReadinessPolicy}.ts`, `auth/{auth.routes,authSecurityEventService}.ts`, `mcp/mcpReadService.ts`, `leader/*`, `workspaces/*`, `tasks/*`, `featureReadiness/*`, `notifications/*`, `testManagementService.ts` | Ekspor `ADMIN_ROLES` & `isAdmin`; ganti 34 literal `['owner', 'admin']`       | `4535d0f4` |
| P1-BE-2 | `http/middleware/rateLimit.ts`, `auth/sessionManager.ts`, `notifications/notificationRoutes.ts`, `tasks/taskAcceptanceCheckService.ts`, `leader/leaderService.ts`, `workspaces/internal/{memberAccess,memberExpiry,workspaceMembership}.ts`, `app.ts`                      | Hapus 22 `any` & `as unknown as` model relasi + standarisasi `iso()`/`DAY_MS` | `4535d0f4` |
| P1-BE-3 | `http/problemDetails.ts`, `http/__tests__/problemDetails.test.ts`                                                                                                                                                                                                          | Pensiunkan alias legacy `formatProblemDetails` dan test alias-nya             | `4535d0f4` |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                             | Environment          | Exit code | Pass / fail / skip                                                                                                                                                                                                                                                                    | AC                     |
| -------------------------------------------------------------------- | -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `npm run validate`                                                   | local                | 0         | `docs:check` 12/12, `docsys:test` 25/25 (4 skipped `# browser`), `docs:completeness` 0 gap baru, `env:examples:test` 5/5, `sdlc:test` 10/10, `migrations:prod:test` 5/5, `agent:policy:test` 22/22, `tier:test` 5/5, `theme:check`, `lint` 0 error (15 web warn), `typecheck` 0 error | AC-2.1                 |
| `npm run quality:test`                                               | local                | 0         | 19/19 pass                                                                                                                                                                                                                                                                            | —                      |
| `npm --prefix apps/api run build`                                    | local                | 0         | tsc build pass                                                                                                                                                                                                                                                                        | AC-2.1                 |
| `rm -rf apps/api/dist && npm --prefix apps/api run test:integration` | `qa_management_test` | 1         | 884/885 pass, 1 pre-existing fail (`dataApiLockdownMigration.test.js`: tabel `requirement_code_renames` tanpa RLS)                                                                                                                                                                    | AC-1.1, AC-3.1, AC-4.1 |

## 4. Deviasi dari rencana

| Deviasi   | Alasan                                 | Masih dalam scope? | Persetujuan baru? |
| --------- | -------------------------------------- | ------------------ | ----------------- |
| Tidak ada | Berjalan sesuai scope Opsi B / Phase 1 | Ya                 | Tidak             |

## 5. Hasil

- PR: [PR #232](https://github.com/oneilreyand/qlickhub/pull/232) (`4535d0f4`, merged `2026-12-17T16:22:21Z`) — **Tier 2** (`owner-approved`) — file Tier 2 yang cocok: `apps/api/src/app.ts`, `apps/api/src/http/middleware/rateLimit.ts`, `apps/api/src/modules/auth/{auth.routes,authSecurityEventService,sessionManager}.ts`, `apps/api/src/modules/mcp/mcpReadService.ts`, `apps/api/src/policies/{featureReadinessPolicy,releaseDecisionPolicy,shared,workspacePolicy}.ts`.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
