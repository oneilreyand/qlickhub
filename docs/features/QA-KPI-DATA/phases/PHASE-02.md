# QA-KPI-DATA — Tahap 4: Build Phase 02 — Bug produksi + tanggal PRD

**Status:** Disetujui — dibangun di `feat/qa-kpi-data-p2`
**Breakdown:** [../breakdown.md](../breakdown.md)
**Baseline:** `origin/main` @ `4910d4e7` (pasca `P16` `PR #272`)
**AC phase ini:** AC-4.1–AC-4.3, AC-5.1–AC-5.3, AC-7.1–AC-7.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, QA-012, RELEASE-005, AI-021, DATA-007, ADR-050, ADR-052, ADR-054

## 1. Approval Window

| Item                             | Isi                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Task ID                          | Lihat [breakdown.md](../breakdown.md) KD-P2 (`P2-BE-1`, `P2-BE-2`, `P2-FE-1`, `P2-MCP-1`)               |
| Branch / baseline commit         | `feat/qa-kpi-data-p2` @ `origin/main` (`4910d4e7`)                                                      |
| File/path yang diizinkan         | Migrasi `20261221000110`, `contracts`, `bugs`, `featureSpecs` (`prd-qa`), `mcp`, `apps/web`, `docs/**`  |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2, menunggu `owner-approved` + migrasi Production Owner) |
| Pemeriksaan yang akan dijalankan | `build`, `contracts`, `apps/web` vitest, `up`/`down`/`up` migrasi, PG suite, `validate`, `quality:check`, `sdlc:check` |
| Risiko & recovery                | Aditif (`bugs` nullable + `feature_prd_qa_milestones` RLS); revert PR + migrasi `down`                  |
| Masa berlaku                     | sampai PR dibuat                                                                                        |

## 2. Catatan build

- **Migrasi:** `20261221000110-add-qa-kpi-production-followup-and-prd-milestones.cjs` (`bugs` + 4 kolom tindak lanjut + CHECK sumber + FK komposit `(workspace_id, follow_up_test_case_id)` → `test_cases(workspace_id, id)`; tabel `feature_prd_qa_milestones` + FK `(feature_task_id, workspace_id)` → `tasks(id, workspace_id)` + `ENABLE ROW LEVEL SECURITY` per `DATA-007`).
- **Backend:** `PUT /v1/workspaces/:workspaceId/bugs/:bugId/production-follow-up`, guard `assertProductionBugFollowUpComplete` di `applyRetestAttempt` (`bugRetest.ts`) dan `updateBug` (`bugMutations.ts`), serta 4 endpoint `prd-qa` di `featureSpecRoutes.ts` (`prdQaService.ts`, `prdQaController.ts`).
- **MCP (`66` → `69` aturan write):** `update_bug_kpi_fields` (`owner`/`admin`/`qa`), `mark_prd_received` (`qa`), `mark_prd_reviewed` (`qa`); nol tool koreksi tanggal PRD & nol pelonggaran `AI-021`.
- **Frontend Atomic UI:** `ProductionBugFollowUpPanel` di `BugWorkPage.tsx` dan `FeaturePrdQaCard` di `TaskDetailDrawer.tsx` (`FeatureContextRail`).
