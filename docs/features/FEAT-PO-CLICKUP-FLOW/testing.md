# FEAT-PO-CLICKUP-FLOW — Tahap 5: Test & Review

**Status:** Kandidat teruji
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, UI-001, UI-002, UI-003, UI-004, UI-005, DOC-005

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI                                                                                                                                         | API/PostgreSQL | UAT/runtime                                                                        | Status   |
| ------ | ----- | ---------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------- | -------- |
| AC-1.1 | P1    | E2               | E2             | `FeaturePropertiesBar.test.tsx`, `TaskDetailDrawer.test.tsx` (1049/1049), merged PR #205                                                        | N/A (FE only)  | Menunggu smoke target                                                              | Kandidat |
| AC-1.2 | P1    | E2               | E2             | `FeatureContextRail.test.tsx`, `FeatureDetailPage.test.tsx`, merged PR #205                                                                     | N/A (FE only)  | Menunggu smoke target                                                              | Kandidat |
| AC-1.3 | P1    | E2/E4            | E2             | `theme:check`, `lint`, `apps/web typecheck`, `build:web`, PR #205 (`verify`/`owner-gate`/`Vercel` `SUCCESS`)                                    | N/A (FE only)  | PR #205 `e2e` 2 gagal `desktop-chromium` (diperbaiki di P2)                        | Kandidat |
| AC-2.1 | P2    | E2/E4            | E2             | `SubtaskProgressCharts.test.tsx`, `SubtaskList.test.tsx`, `SubtaskRoleTimeline.test.tsx`, `TaskDetailDrawer.test.tsx` (184 files / 1061 passed) | N/A (FE only)  | 4 E2E spec disesuaikan; verifikasi PostgreSQL/Playwright berjalan di CI PR Phase 2 | Kandidat |

## 2. Outcome pemeriksaan

| Perintah / observasi                              | Environment | Exit code | Pass / fail / skip / warn                                                                                                                                        | AC          | Outcome        | Tindak lanjut                                                       |
| ------------------------------------------------- | ----------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- | ------------------------------------------------------------------- |
| PR #205 (`230e7354`) GitHub Checks                | CI          | —         | `verify`, `owner-gate`, `Vercel` `SUCCESS`; `e2e` (`49855511433`) `FAILURE`: 107 pass, 1 skip, 2 fail (`desktop-chromium` `open-claim`, `subtask-assignee-sync`) | AC-1.1..1.3 | gagal di `e2e` | Root cause (`SubtaskSummaryRow` `stopPropagation`) diperbaiki di P2 |
| `npm --prefix apps/web run test` (Phase 2)        | local       | 0         | 184 files, 1061 passed, 0 failed                                                                                                                                 | AC-2.1      | sukses         | —                                                                   |
| `npm --prefix apps/web run typecheck` (Phase 2)   | local       | 0         | 0 errors                                                                                                                                                         | AC-2.1      | sukses         | —                                                                   |
| `npm run theme:check` (Phase 2)                   | local       | 0         | passed                                                                                                                                                           | AC-2.1      | sukses         | —                                                                   |
| `npm run lint` (Phase 2)                          | local       | 0         | 0 errors, 15 pre-existing warnings                                                                                                                               | AC-2.1      | sukses         | —                                                                   |
| `npm run docs:check && npm run docs:completeness` | local       | 0         | dijalankan setelah perbaikan status `README.md`                                                                                                                  | SDLC-002    | sukses         | —                                                                   |
| `npm run sdlc:check -- --base origin/main`        | local       | 0         | diverifikasi pada akhir Phase 2                                                                                                                                  | SDLC-002    | sukses         | —                                                                   |
| `node scripts/checkTier.mjs --base origin/main`   | local       | 0         | Tier 1 (0 file Tier 2)                                                                                                                                           | AI-020      | sukses         | —                                                                   |
| `npm run build:web` (Phase 2)                     | local       | 0         | dijalankan pada langkah finalisasi Phase 2                                                                                                                       | AC-2.1      | sukses         | —                                                                   |

## 3. Bukti UI (bila UI berubah)

| Layar / state                             | Phone                                                        | Tablet                                              | Desktop                                                     | Keyboard & a11y                                                                            | Link screenshot |
| ----------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------- |
| `/work/features/:featureId` (P1)          | CSS & unit verified; CI E2E `mobile-chromium` `107 passed`   | Menunggu CI E2E Phase 2                             | 2 E2E `desktop-chromium` PR #205 diperbaiki di Phase 2      | `aria-label`, `role="tablist"`, `min-h-[44px]` mobile, `useDismissableLayer`               | —               |
| `/work/features/:featureId?tahap=task` P2 | Unit test & responsif CSS stack (`flex-col`, `min-h-[44px]`) | `md:grid-cols-2` mini charts + header tabel ringkas | Unified table + Donut + Area bars + Hero Gantt fokus jadwal | `role="tablist"`, `aria-pressed` area bars, `role="img"` donut, tanpa nested button di row | —               |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                                                              | Temuan                                                                                                                                                                                                        | Status                    |
| --------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Reuse / DRY                 | Inspeksi `TaskDetailDrawer.tsx`, `molecules/`, `organisms/`                                 | Menarik `subtaskWorkspaceNode` tunggal di `TaskDetailDrawer.tsx` untuk `task-summary` & `subtasks`; memakai ulang `TaskScheduleHealthBadge`, `TaskStatusBadge`, `Accordion`, `calculateSubtaskScheduleHealth` | resolved                  |
| Duplikasi / tumpang tindih  | Inspeksi `FeatureStagePanels.tsx`, `SubtaskList.tsx`, `SubtaskRoleTimeline.tsx`             | Menghapus kartu duplikat `Root task` (`FeatureRootTaskBar` ringkas), menghapus 5 kotak counter statis diganti `SubtaskProgressCharts`, dan memisahkan 4 kartu Handoff ke tab `Handoff` dari Hero Gantt        | resolved                  |
| Kode usang / tidak terpakai | `eslint` + `tsc --noEmit` + inspeksi `SubtaskList.tsx` & `SubtaskSummaryRow.tsx`            | Menghapus import `ProgressBar` yang tidak terpakai & `onClick stopPropagation` mati di `SubtaskSummaryRow.tsx`; mempertahankan `FeatureTaskSummary` untuk drawer & unit test legacy                           | resolved                  |
| Boundary & best practice    | Inspeksi `SubtaskProgressCharts.tsx`, `SubtaskAccordionItem.tsx`, `SubtaskRoleTimeline.tsx` | `SubtaskProgressCharts` murni derivasi presentasi data API (`DATA-001`); tidak ada nested `<button>` di `AccordionTrigger`; E2E `desktop-chromium` regression diuji via unit test + CI                        | resolved                  |
| Bukti regresi               | Full Vitest `apps/web` (`184` files / `1061` tests), `typecheck`, `theme:check`, `lint`     | 0 failures lokal; Playwright penuh di PostgreSQL menunggu CI PR Phase 2                                                                                                                                       | resolved (menunggu CI E4) |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang                                                  | Hasil         | AC terdampak / gap                                            |
| ----- | -------------------------- | ------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------- |
| P1    | GitHub CI + Owner merge    | `verify`/`owner-gate`/`Vercel` `SUCCESS`; `e2e` `49855511433` 2 fail `desktop` | Merged (#205) | 2 kegagalan `desktop-chromium` diatasi di Phase 2             |
| P2    | Menunggu CI / Review       | Menunggu check PR Phase 2 GitHub (`verify` + `e2e` PostgreSQL/Playwright)      | Pending       | Verifikasi browser PostgreSQL penuh pada runner CI PR Phase 2 |
