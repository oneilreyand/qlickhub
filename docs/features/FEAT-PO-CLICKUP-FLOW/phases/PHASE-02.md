# FEAT-PO-CLICKUP-FLOW — Tahap 4: Build Phase 02 — Unified Tahap Task (Mini Charts, Subtask Table & Hero Gantt)

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-2.1
**Applicable Policy IDs:** AI-007, AI-009, AI-013, AI-014, AI-020, UI-001, UI-002, UI-003, UI-004, UI-005, DATA-001, AUTH-002, DOMAIN-005, SDLC-001, SDLC-002

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | `FEAT-PO-CLICKUP-FLOW` (Phase 2)                                                                                                                                                                                                                                                    |
| Branch / baseline commit         | `feat/po-clickup-p2-task-hub-gantt` @ `a8449844` (`main`)                                                                                                                                                                                                                           |
| File/path yang diizinkan         | `docs/features/FEAT-PO-CLICKUP-FLOW/**`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `TODO.md`, `apps/web/src/components/ui/**`, `apps/web/e2e/specs/**` (hanya UI Tier 1, zero API/DB/Tier 2)                                                                                             |
| Urutan aksi yang diizinkan       | diagnosa E2E → edit komponen & test → jalankan validasi lokal → commit → push → PR Tier 1 → auto-merge                                                                                                                                                                              |
| Pemeriksaan yang akan dijalankan | `npm --prefix apps/web run test`, `npm --prefix apps/web run typecheck`, `npm run theme:check`, `npm run lint`, `npm run docs:check`, `npm run docs:completeness`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main`, `npm run build:web` |
| Risiko & recovery                | Perubahan frontend + E2E specs saja di branch terpisah; rollback cukup revert PR                                                                                                                                                                                                    |
| Masa berlaku                     | sampai PR Phase 2 dibuat & diverifikasi CI                                                                                                                                                                                                                                          |
| Disetujui                        | Owner, 2026-12-17, pesan `ok jalankan`                                                                                                                                                                                                                                              |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                | Ringkasan                                                                                                                                                                  | Commit  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| P2-FE-1 | `SubtaskProgressCharts.tsx`, `SubtaskList.tsx`, `SubtaskSummaryRow.tsx`, `SubtaskAccordionItem.tsx`, `TaskDetailDrawer.tsx`, `FeatureStagePanels.tsx`       | Menyatukan `?tahap=task` (bar ringkas `FeatureRootTaskBar` + `SubtaskList` langsung), menambah Donut & Area Bar, REQ chip, aksi buka halaman subtask, dan inline quick-add | Pending |
| P2-FE-2 | `SubtaskRoleTimeline.tsx`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`                                                                                              | Memisah mode Hero Gantt (`timeline`, default `Fokus Jadwal Feature`) dan `handoff` pipeline antarperan                                                                     | Pending |
| P2-QA-1 | `SubtaskSummaryRow.tsx`, `SubtaskProgressCharts.test.tsx`, `SubtaskList.test.tsx`, `SubtaskRoleTimeline.test.tsx`, `TaskDetailDrawer.test.tsx`, 4 E2E specs | Menghapus `stopPropagation` pada `SubtaskSummaryRow` penyebab timeout `desktop-chromium` & menyelaraskan test unit + Playwright E2E specs                                  | Pending |

## 3. Pemeriksaan yang dijalankan

Dicatat bersama hasil run aktual di [testing.md](../testing.md).

## 4. Deviasi dari rencana

| Deviasi   | Alasan | Masih dalam scope? | Persetujuan baru? |
| --------- | ------ | ------------------ | ----------------- |
| Tidak ada | —      | ya                 | tidak             |

## 5. Hasil

- Tier PR: Tier 1 (`node scripts/checkTier.mjs --base origin/main` — nol file Tier 2).
- Lanjut ke [testing.md](../testing.md) untuk verifikasi akhir & CI.
