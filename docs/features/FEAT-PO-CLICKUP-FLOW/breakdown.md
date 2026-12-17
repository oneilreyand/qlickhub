# FEAT-PO-CLICKUP-FLOW — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner (2026-12-16, pesan `ok jalakan phase 1`); sekaligus Approval Window untuk Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, SDLC-002

## 1. Peta phase

```mermaid
flowchart LR
    P1["Phase 1: Feature Detail Split-View<br/>AC-1.1, AC-1.2, AC-1.3"] --> P2["Phase 2: Unified Tahap Task<br/>AC-2.1"]
    P2 --> P3["Phase 3: ClickUp Doc Plan & PRD<br/>AC-3.1"]
    P3 --> P4["Phase 4: Task Hub List/Kanban/Jadwal<br/>AC-4.1"]
    P4 --> P5["Phase 5: Subtask Detail, Beranda & Inbox<br/>AC-5.1"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)                                | AC                     | WRA  | Bergantung pada | Status            |
| ----- | -------------------------------------------------------------------- | ---------------------- | ---- | --------------- | ----------------- |
| P1    | Feature Detail Split-View (Properties Bar, Stepper ringkas, Rail)    | AC-1.1, AC-1.2, AC-1.3 | 3/16 | —               | Selesai (PR #205) |
| P2    | Unified Tahap Task (Mini Charts, Subtask Table, Hero Gantt)          | AC-2.1                 | 5/16 | P1              | Selesai (PR #207) |
| P3    | ClickUp Doc Tahap Plan & Unified PRD (Gambar, Grafik, Tabel)         | AC-3.1                 | 5/16 | P2              | Selesai (PR #208) |
| P4    | Task Hub List (Nested Subtasks, Group By, Quick-Add), Kanban, Jadwal | AC-4.1                 | 6/16 | P3              | Selesai (PR #209) |
| P5    | Detail Subtask Dev & QA, Beranda PO, PO Inbox, Command Palette `⌘K`  | AC-5.1                 | 6/16 | P4              | Selesai (PR #211) |

## 2. Task per phase

### Phase 1 — Feature Detail ClickUp Split-View

| Task ID | Layer | Pekerjaan                                                                                     | File/path perkiraan                                                                                                       | AC             | Bukti selesai                                                 | Assignee          |
| ------- | ----- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------- | ----------------- |
| P1-BE-1 | BE    | N/A — reuse `PATCH /tasks/:id` & release readiness API existing                               | —                                                                                                                         | AC-1.1, AC-1.2 | Terkonfirmasi tidak ada perubahan backend                     | N/A               |
| P1-FE-1 | FE    | Buat `FeaturePropertiesBar` (inline edit Planner + read-only non-Planner)                     | `apps/web/src/components/ui/organisms/taskDetail/FeaturePropertiesBar.tsx`                                                | AC-1.1, AC-1.3 | Vitest + `theme:check` + `typecheck`                          | Gemini 4 Hydrogen |
| P1-FE-2 | FE    | Buat `FeatureContextRail` & integrasikan Split-View di `FeatureDetailPage`/`TaskDetailDrawer` | `apps/web/src/components/ui/organisms/taskDetail/FeatureContextRail.tsx`, `TaskDetailDrawer.tsx`, `FeatureDetailPage.tsx` | AC-1.2, AC-1.3 | Vitest `FeatureDetailPage` + `TaskDetailDrawer` + `build:web` | Gemini 4 Hydrogen |
| P1-QA-1 | QA    | Verifikasi state UI, Light/Dark, 3 viewport, & lint/validate/build                            | `apps/web/src/components/ui/organisms/taskDetail/__tests__/**`, `apps/web/src/pages/__tests__/FeatureDetailPage.test.tsx` | AC-1.1..1.3    | `npm run validate`, Vitest, `npm run build:web`               | Verifier / CI     |

WRA Phase 1 (8 dimensi, 0–2): requirement 0 · lapisan 0 · data 0 · authorization 0 · contract 0 · ketersinggungan 1 · validasi 2 · eksternal 0 = **3/16**.

### Phase 2 — Unified Tahap Task

- `P2-BE-1`: `N/A` (reuse subtask, delivery trace, & update task API existing).
- `P2-FE-1`: [SubtaskProgressCharts](../../../apps/web/src/components/ui/molecules/SubtaskProgressCharts.tsx) (Donut status & Horizontal Bar area aktif), penyatuan `?tahap=task` (`FeatureRootTaskBar` + `SubtaskList` terpadu), tombol buka halaman subtask penuh, dan upgrade Hero Gantt fokus jadwal Feature + tab Handoff terpisah pada [SubtaskRoleTimeline](../../../apps/web/src/components/ui/molecules/SubtaskRoleTimeline.tsx) (`AC-2.1`).
- `P2-QA-1`: Perbaikan akar timeout `desktop-chromium` pada `SubtaskSummaryRow` (`stopPropagation`) serta verifikasi Vitest, `theme:check`, `lint`, `typecheck`, `build:web`, dan Playwright E2E CI (`open-claim.spec.ts`, `subtask-assignee-sync.spec.ts`, `subtask-feature-schedule.spec.ts`, `read-only-affordance.spec.ts`).

Lihat catatan build Phase 2 di [phases/PHASE-02.md](phases/PHASE-02.md).

### Phase 3 — ClickUp Doc Tahap Plan & Unified PRD

- `P3-BE-1`: `N/A` (reuse Brief, Requirement, FeatureSpec, dan Link API existing).
- `P3-FE-1`: Quick-insert Tabel, Grafik Metrik (`chart`), Diagram Mermaid (`mermaid`), dan Callout di [RichTextEditor](../../../apps/web/src/components/ui/molecules/RichTextEditor.tsx); kanvas Plan ClickUp-style di `FeaturePlanSummary` & `FeatureSpecPlanPanel`; serta Unified PRD (`FeaturePrdSummary` + `TaskDetailDrawer`) dengan strip cakupan AC, Scope 2-kolom, switcher `Daftar | Tabel Matriks`, dan editor Brief/Requirement inline (`AC-3.1`).
- `P3-QA-1`: Unit test di `RichTextEditor.test.tsx`, `FeatureStagePanels.test.tsx`, `TaskDetailDrawer.test.tsx`, plus `theme:check`, `lint`, `typecheck`, `docs:check`, `build:web`.

Lihat catatan build Phase 3 di [phases/PHASE-03.md](phases/PHASE-03.md).

### Phase 4 — Task Hub List, Kanban & Jadwal

- `P4-BE-1`: `N/A` (reuse `fetchTasks` dengan `includeSubtasks` & `listSubtasks`).
- `P4-FE-1`: [TaskCollection](../../../apps/web/src/components/ui/organisms/TaskCollection.tsx) (Group By `Status | Folder | Prioritas` & Expandable Nested Subtasks), [TaskHubKanbanBoard](../../../apps/web/src/components/ui/organisms/taskHub/TaskHubKanbanBoard.tsx) (mode `Semua Feature | Subtask Feature`), dan [TaskHubSchedule](../../../apps/web/src/components/ui/organisms/taskHub/TaskHubSchedule.tsx) (integrasi `TaskTimelineView` Gantt + `Ringkasan Kartu`) (`AC-4.1`).
- `P4-QA-1`: Perbaikan selector baris pada `subtask-assignee-sync.spec.ts:82` (temuan E2E PR #207) serta unit test `TaskCollection.test.tsx` & `TaskHubViews.test.tsx`.

Lihat catatan build Phase 4 di [phases/PHASE-04.md](phases/PHASE-04.md).

### Phase 5 — Detail Subtask, Beranda PO, PO Inbox & Command Palette `⌘K`

- `P5-BE-1`: `N/A` (reuse queue, overview root tasks, & subtask API existing).
- `P5-FE-1`: Sticky metadata + AC progress bar pada [SubtaskWorkView](../../../apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx), ringkasan progres Test Case QA pada [QaSubtaskWorkView](../../../apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx), daftar Feature Prioritas Aktif di [OverviewStoreDashboard](../../../apps/web/src/components/ui/organisms/OverviewStoreDashboard.tsx), filter cepat bucket di [RoleAwareWorkQueuePanel](../../../apps/web/src/components/ui/organisms/myTasks/RoleAwareWorkQueuePanel.tsx), dan [CommandPaletteModal](../../../apps/web/src/components/ui/molecules/CommandPaletteModal.tsx) (`⌘K` / `Ctrl+K`) via `Header` + `AppLayout` (`AC-5.1`).
- `P5-QA-1`: Unit test di `CommandPaletteModal.test.tsx`, `OverviewStoreDashboard.test.tsx`, `RoleAwareWorkQueuePanel.test.tsx`, `SubtaskWorkPage.test.tsx`, `QaSubtaskWorkPage.test.tsx`, `Header.test.tsx`, dan `AppLayout.test.tsx`.

Lihat catatan build Phase 5 di [phases/PHASE-05.md](phases/PHASE-05.md).

## 3. Risiko lintas phase

| Risiko                                                                       | Phase | Mitigasi / rollback                                                                     |
| ---------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------- |
| Regresi test pada `TaskDetailDrawer.test.tsx` & `FeatureDetailPage.test.tsx` | P1    | Jaga kompatibilitas `layout="drawer"` dan selector test existing; tambah unit test baru |
| Konflik jadwal parent–child `409` saat edit tanggal inline                   | P1    | Tangkap error 409/400 dari backend dan tampilkan pesan jelas tanpa kehilangan UI state  |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                                                              | Kapan akan diminta                     |
| ----- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| P1    | Perubahan menyentuh path Tier 2, contract/API/DB, atau gagal di luar scope Phase 1          | Sebelum melakukan mutasi di luar scope |
| P2–P5 | Mulai eksekusi Phase 2 hanya setelah Phase 1 selesai dan mendapat konfirmasi lanjut Phase 2 | Setelah PR Phase 1 siap/direview       |
