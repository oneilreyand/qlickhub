# FEAT-PO-CLICKUP-FLOW — Tahap 4: Build Phase 04 — Task Hub List, Kanban & Jadwal

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-4.1
**Applicable Policy IDs:** AI-007, AI-009, AI-013, AI-014, AI-020, UI-001, UI-002, UI-003, UI-004, UI-005, DATA-001, AUTH-002, SDLC-001, SDLC-002

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | `FEAT-PO-CLICKUP-FLOW` (Phase 4)                                                                                                                                                                                                                                                    |
| Branch / baseline commit         | `feat/po-clickup-p4-task-hub` @ `07dfd8b2` (`main`)                                                                                                                                                                                                                                 |
| File/path yang diizinkan         | `docs/features/FEAT-PO-CLICKUP-FLOW/**`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `TODO.md`, `apps/web/src/components/ui/**`, `apps/web/e2e/specs/subtask-assignee-sync.spec.ts` (hanya UI Tier 1, zero API/DB/Tier 2)                                                                  |
| Urutan aksi yang diizinkan       | implementasi List/Kanban/Jadwal Task Hub + perbaikan selector E2E → tambah unit test → jalankan validasi lokal → commit → push → PR Tier 1 → auto-merge                                                                                                                             |
| Pemeriksaan yang akan dijalankan | `npm --prefix apps/web run test`, `npm --prefix apps/web run typecheck`, `npm run theme:check`, `npm run lint`, `npm run docs:check`, `npm run docs:completeness`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main`, `npm run build:web` |
| Risiko & recovery                | Perubahan frontend + 1 selector E2E saja di branch terpisah; rollback cukup revert PR                                                                                                                                                                                               |
| Masa berlaku                     | sampai PR Phase 4 dibuat & diverifikasi CI                                                                                                                                                                                                                                          |
| Disetujui                        | Owner, 2026-12-17, pesan `ok jalankan`                                                                                                                                                                                                                                              |

## 2. Log perubahan

| Task    | File berubah                                                                        | Ringkasan                                                                                                                                      | Commit  |
| ------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| P4-FE-1 | `TaskCollection.tsx`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`                           | Menambah switcher **Group By** (`Status \| Folder \| Prioritas`) & **Expandable Nested Subtasks** per baris Feature di desktop & mobile card   | Pending |
| P4-FE-2 | `TaskHubKanbanBoard.tsx`, `TaskHubDashboardTemplate.tsx`                            | Menambah mode Kanban **`Semua Feature \| Subtask Feature`** (read-only per status + tombol langsung buka Subtask Kanban dari kartu Feature)    | Pending |
| P4-FE-3 | `TaskHubSchedule.tsx`, `TaskHubDashboardTemplate.tsx`                               | Mengintegrasikan `TaskTimelineView` Gantt sebagai mode default **`Timeline Gantt`** + mode **`Ringkasan Kartu`** di tab Jadwal Task Hub        | Pending |
| P4-QA-1 | `subtask-assignee-sync.spec.ts`, `TaskCollection.test.tsx`, `TaskHubViews.test.tsx` | Memperbaiki selector baris `subtask-assignee-sync.spec.ts:82` (temuan E2E PR #207) & menambah tes Group By, Nested Subtasks, Kanban & Schedule | Pending |

## 3. Pemeriksaan yang dijalankan

Dicatat bersama hasil run aktual di [testing.md](../testing.md).

## 4. Deviasi dari rencana

| Deviasi   | Alasan | Masih dalam scope? | Persetujuan baru? |
| --------- | ------ | ------------------ | ----------------- |
| Tidak ada | —      | ya                 | tidak             |

## 5. Hasil

- Tier PR: Tier 1 (`node scripts/checkTier.mjs --base origin/main` — nol file Tier 2).
- Lanjut ke [testing.md](../testing.md) untuk verifikasi akhir & CI.
