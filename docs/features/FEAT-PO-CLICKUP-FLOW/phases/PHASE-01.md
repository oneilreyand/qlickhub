# FEAT-PO-CLICKUP-FLOW — Tahap 4: Build Phase 01 — Feature Detail ClickUp Split-View

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-1.3
**Applicable Policy IDs:** AI-009, AI-013, AI-014, UI-001, UI-002, UI-003, UI-004, UI-005, FLOW-002, DOMAIN-005

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | `FEAT-PO-CLICKUP-FLOW` (Phase 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Branch / baseline commit         | `feat/po-clickup-p1-feature-split` @ `600809f6`                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| File/path yang diizinkan         | `docs/features/FEAT-PO-CLICKUP-FLOW/**`, `docs/features/FEATURE_CATALOG.md`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `TODO.md`, `apps/web/src/pages/FeatureDetailPage.tsx`, `apps/web/src/pages/__tests__/FeatureDetailPage.test.tsx`, `apps/web/src/components/ui/molecules/FeatureStageStepper.tsx`, `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx`, `apps/web/src/components/ui/organisms/taskDetail/**`, test terkait di `apps/web/src/components/ui/**/__tests__/**` |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR → auto-merge (Tier 1)                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Pemeriksaan yang akan dijalankan | `npm --prefix apps/web run test`, `npm run theme:check`, `npm run lint`, `npm --prefix apps/web run typecheck`, `npm run docs:check`, `npm run docs:completeness`, `npm run sdlc:check -- --base origin/main`, `npm run build:web`                                                                                                                                                                                                                                                  |
| Risiko & recovery                | Perubahan frontend saja pada branch terpisah; rollback cukup revert PR                                                                                                                                                                                                                                                                                                                                                                                                              |
| Masa berlaku                     | sampai PR Phase 1 dibuat / selesai diverifikasi                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Disetujui                        | Owner, 2026-12-16, pesan `ok jalakan phase 1`                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                                                                                                                | Ringkasan                                                                                                                                | Commit  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| P1-FE-1 | `FeaturePropertiesBar.tsx`, `FeaturePropertiesBar.test.tsx`, `taskDetail/index.ts`                                                                                                                                                                                                          | Strip properti inline Feature (Status, Prioritas, Jadwal, Folder, PIC, Readiness) untuk Planner & read-only role                         | Pending |
| P1-FE-2 | `FeatureContextRail.tsx`, `FeatureContextRail.test.tsx`, `TaskDetailPageFrame.tsx`, `FeatureStageStepper.tsx`, `FeatureSpecDraftPanel.tsx`, `TaskDetailDrawer.tsx`, `FeatureDetailPage.tsx`, `FeatureDetailPage.test.tsx`, `TaskDetailDrawer.test.tsx`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` | Sticky 3-tab context rail (`Rilis & Gate`, `Diskusi`, `Aktivitas & Bug`), Split-View shell, & pemindahan `ReleaseAssurancePanel` ke rail | Pending |

## 3. Pemeriksaan yang dijalankan

| Perintah                                          | Environment | Exit code | Pass / fail / skip                                                                        | AC          |
| ------------------------------------------------- | ----------- | --------- | ----------------------------------------------------------------------------------------- | ----------- |
| `npm --prefix apps/web run test`                  | local       | 0         | 182 files / 1049 passed, 0 fail                                                           | AC-1.1..1.3 |
| `npm run docs:check && npm run docs:completeness` | local       | 0         | passed (0 new gaps)                                                                       | SDLC-002    |
| `npm run theme:check` (via `validate`)            | local       | 0         | passed                                                                                    | AC-1.3      |
| `npm run lint` (via `validate`)                   | local       | 0         | passed                                                                                    | AC-1.1..1.3 |
| `npm --prefix apps/web run typecheck`             | local       | 0         | passed                                                                                    | AC-1.1..1.3 |
| `npm run validate` (full)                         | local       | 2         | gagal di `apps/api` typecheck (missing `@modelcontextprotocol/*` di `node_modules` lokal) | —           |
| `npm run build:web`                               | local       | 0         | built (`dist/` 1882 modules)                                                              | AC-1.3      |

## 4. Deviasi dari rencana

| Deviasi   | Alasan | Masih dalam scope? | Persetujuan baru? |
| --------- | ------ | ------------------ | ----------------- |
| Tidak ada | —      | ya                 | tidak             |

## 5. Hasil

- PR #205 (`230e7354af1d44d0b337cdc50a682534df49fd32`, Tier 1) sudah **merged** pada 2026-12-16 (`verify`, `owner-gate`, `Vercel` `SUCCESS`; job `e2e` `49855511433` `FAILURE`: `107 passed, 1 skipped, 2 failed` pada `desktop-chromium` di `open-claim.spec.ts` & `subtask-assignee-sync.spec.ts` — ditangani di [PHASE-02.md](PHASE-02.md)).
- Lanjut ke [PHASE-02.md](PHASE-02.md) dan [testing.md](../testing.md).
