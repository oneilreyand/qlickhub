# FEAT-PO-CLICKUP-FLOW — Tahap 5: Test & Review

**Status:** Kandidat teruji
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, UI-001, UI-002, UI-003, UI-004, UI-005, DOC-005

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI                                                                                                                            | API/PostgreSQL | UAT/runtime                                                 | Status   |
| ------ | ----- | ---------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------- | -------- |
| AC-1.1 | P1    | E2               | E2             | `FeaturePropertiesBar.test.tsx`, `TaskDetailDrawer.test.tsx` (1049/1049), merged PR #205                                           | N/A (FE only)  | Menunggu smoke target                                       | Kandidat |
| AC-1.2 | P1    | E2               | E2             | `FeatureContextRail.test.tsx`, `FeatureDetailPage.test.tsx`, merged PR #205                                                        | N/A (FE only)  | Menunggu smoke target                                       | Kandidat |
| AC-1.3 | P1    | E2/E4            | E2             | `theme:check`, `lint`, `apps/web typecheck`, `build:web`, PR #205 (`verify`/`owner-gate`/`Vercel` `SUCCESS`)                       | N/A (FE only)  | PR #205 `e2e` 2 gagal `desktop-chromium` (diperbaiki P2)    | Kandidat |
| AC-2.1 | P2    | E2/E4            | E2             | `SubtaskProgressCharts.test.tsx`, `SubtaskList.test.tsx`, `SubtaskRoleTimeline.test.tsx`, `TaskDetailDrawer.test.tsx`, merged #207 | N/A (FE only)  | PR #207 `verify` `SUCCESS`; CI `e2e` `49961400059` berjalan | Kandidat |
| AC-3.1 | P3    | E2/E4            | E2             | `RichTextEditor.test.tsx`, `FeatureStagePanels.test.tsx`, `FeatureSpecPlanPanel.test.tsx`, `TaskDetailDrawer.test.tsx` (184/1064)  | N/A (FE only)  | Verifikasi browser penuh berjalan di CI PR Phase 3          | Kandidat |

## 2. Outcome pemeriksaan

| Perintah / observasi                              | Environment | Exit code | Pass / fail / skip / warn                                                                                                                                        | AC          | Outcome           | Tindak lanjut                              |
| ------------------------------------------------- | ----------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------- | ------------------------------------------ |
| PR #205 (`230e7354`) GitHub Checks                | CI          | —         | `verify`, `owner-gate`, `Vercel` `SUCCESS`; `e2e` (`49855511433`) `FAILURE`: 107 pass, 1 skip, 2 fail (`desktop-chromium` `open-claim`, `subtask-assignee-sync`) | AC-1.1..1.3 | gagal di `e2e`    | Diperbaiki di Phase 2 (PR #207)            |
| PR #207 (`ca4d25d8`) GitHub Checks                | CI          | —         | `verify`, `owner-gate`, `Vercel` `SUCCESS`; `e2e` (`49961400059`) berstatus `in_progress` saat mulai Phase 3                                                     | AC-2.1      | merged; E2E jalan | Pantau hasil akhir job `e2e` `49961400059` |
| `npm --prefix apps/web run test` (Phase 3)        | local       | 0         | 184 files, 1064 passed, 0 failed                                                                                                                                 | AC-3.1      | sukses            | —                                          |
| `npm --prefix apps/web run typecheck` (Phase 3)   | local       | 0         | 0 errors                                                                                                                                                         | AC-3.1      | sukses            | —                                          |
| `npm run theme:check` (Phase 3)                   | local       | 0         | passed                                                                                                                                                           | AC-3.1      | sukses            | —                                          |
| `npm run lint` (Phase 3)                          | local       | 0         | 0 errors, 15 pre-existing warnings                                                                                                                               | AC-3.1      | sukses            | —                                          |
| `npm run docs:check && npm run docs:completeness` | local       | 0         | passed (12/12 docs test, 0 new completeness gaps)                                                                                                                | SDLC-002    | sukses            | —                                          |
| `npm run build:web` (Phase 3)                     | local       | 0         | built (`4.76s`)                                                                                                                                                  | AC-3.1      | sukses            | —                                          |

## 3. Bukti UI (bila UI berubah)

| Layar / state                                       | Phone                                                | Tablet                                                 | Desktop                                                     | Keyboard & a11y                                                                     | Link screenshot |
| --------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------- |
| `/work/features/:featureId?tahap=task` (Phase 2)    | Stack responsif (`flex-col`, `min-h-[44px]`)         | `md:grid-cols-2` mini charts + header tabel ringkas    | Unified table + Donut + Area bars + Hero Gantt fokus jadwal | `role="tablist"`, `aria-pressed` area bars, `role="img"` donut                      | —               |
| `/work/features/:featureId?tahap=plan` & `prd` (P3) | Toolbar editor membungkus rapi; scope & tabel scroll | Grid 2-kolom Scope & kontrol toolbar responsif (`sm+`) | ClickUp Doc `Ide awal`, strip AC, inline Brief/REQ, Matriks | `aria-label` editor & insert Tabel/Grafik/Mermaid/Callout; `role="tablist"` PRD Req | —               |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                                                          | Temuan                                                                                                                                                                         | Status                    |
| --------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| Reuse / DRY                 | Inspeksi `RichTextEditor.tsx`, `FormattedText.tsx`, `FeatureStagePanels.tsx`            | Memakai ulang renderer `FormattedText`, `PrdMetricChartViewer`, `MermaidViewer`, `TaskDetailProductBriefTab`, `TaskDetailSpecsTab`, dan `FeatureReferencesAndMedia`            | resolved                  |
| Duplikasi / tumpang tindih  | Inspeksi `TaskDetailDrawer.tsx` & `FeatureStagePanels.tsx`                              | Editor Brief & Requirement dibuka inline di `prd-summary` tanpa menggandakan komponen form; tombol quick-insert memakai satu helper `insertBlockSnippet`                       | resolved                  |
| Kode usang / tidak terpakai | `eslint` + `tsc --noEmit` + inspeksi `FeatureStagePanels.tsx` & `RichTextEditor.tsx`    | Tidak ada import/state mati; `initialTab="brief"`/`"prd"` dan `data-testid="rich-text-diagram-studio-btn"` tetap terjaga untuk kompatibilitas tes & drawer                     | none found                |
| Boundary & best practice    | Inspeksi `FeaturePrdSummary`, `RichTextEditor.tsx`, `TaskDetailDrawer.tsx`              | Ringkasan cakupan PRD murni derivasi `trace` backend (`DATA-001`); dirty guard `activeSectionIsDirty` & `discardDraftAndContinue` mencakup inline Brief editor di `?tahap=prd` | resolved                  |
| Bukti regresi               | Full Vitest `apps/web` (`184` files / `1064` tests), `typecheck`, `theme:check`, `lint` | `0` error/fail lokal; verifikasi Playwright PostgreSQL penuh berjalan di GitHub Actions CI                                                                                     | resolved (menunggu CI E4) |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang                                                  | Hasil         | AC terdampak / gap                                            |
| ----- | -------------------------- | ------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------- |
| P1    | GitHub CI + Owner merge    | `verify`/`owner-gate`/`Vercel` `SUCCESS`; `e2e` `49855511433` 2 fail `desktop` | Merged (#205) | 2 kegagalan `desktop-chromium` diatasi di Phase 2             |
| P2    | GitHub CI + Owner merge    | `verify`/`owner-gate`/`Vercel` `SUCCESS`; `e2e` `49961400059` berjalan         | Merged (#207) | Pantau hasil akhir `e2e` `49961400059`                        |
| P3    | Menunggu CI / Review       | Menunggu check PR Phase 3 GitHub (`verify` + `e2e` PostgreSQL/Playwright)      | Pending       | Verifikasi browser PostgreSQL penuh pada runner CI PR Phase 3 |
