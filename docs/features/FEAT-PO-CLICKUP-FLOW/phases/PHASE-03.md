# FEAT-PO-CLICKUP-FLOW — Tahap 4: Build Phase 03 — ClickUp Doc Tahap Plan & Unified PRD

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-3.1
**Applicable Policy IDs:** AI-007, AI-009, AI-013, AI-014, AI-020, UI-001, UI-002, UI-003, UI-004, UI-005, DATA-001, AUTH-002, SDLC-001, SDLC-002

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | `FEAT-PO-CLICKUP-FLOW` (Phase 3)                                                                                                                                                                                                                                                    |
| Branch / baseline commit         | `feat/po-clickup-p3-plan-prd-doc` @ `ca4d25d8` (`main`)                                                                                                                                                                                                                             |
| File/path yang diizinkan         | `docs/features/FEAT-PO-CLICKUP-FLOW/**`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `TODO.md`, `apps/web/src/components/ui/**` (hanya UI Tier 1, zero API/DB/Tier 2)                                                                                                                      |
| Urutan aksi yang diizinkan       | upgrade editor & kanvas Plan/PRD → tambah unit test → jalankan validasi lokal → commit → push → PR Tier 1 → auto-merge                                                                                                                                                              |
| Pemeriksaan yang akan dijalankan | `npm --prefix apps/web run test`, `npm --prefix apps/web run typecheck`, `npm run theme:check`, `npm run lint`, `npm run docs:check`, `npm run docs:completeness`, `npm run sdlc:check -- --base origin/main`, `node scripts/checkTier.mjs --base origin/main`, `npm run build:web` |
| Risiko & recovery                | Perubahan frontend saja di branch terpisah; rollback cukup revert PR                                                                                                                                                                                                                |
| Masa berlaku                     | sampai PR Phase 3 dibuat & diverifikasi CI                                                                                                                                                                                                                                          |
| Disetujui                        | Owner, 2026-12-17, pesan `ok jalankan`                                                                                                                                                                                                                                              |

## 2. Log perubahan

| Task    | File berubah                                                                                                               | Ringkasan                                                                                                                                                                           | Commit  |
| ------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| P3-FE-1 | `RichTextEditor.tsx`, `FeatureSpecPlanPanel.tsx`, `FeatureStagePanels.tsx` (`FeaturePlanSummary`)                          | Menambah tombol toolbar Sisipkan Tabel, Grafik Metrik (`chart`), Diagram Mermaid (`mermaid`), & Callout; meng-upgrade `Ide awal` Plan dengan `RichTextEditor` & kanvas Plan Feature | Pending |
| P3-FE-2 | `FeatureStagePanels.tsx` (`FeaturePrdSummary`), `TaskDetailDrawer.tsx`                                                     | Menambah strip cakupan AC PRD, callout Scope 2-kolom, switcher `Daftar \| Tabel Matriks` Requirement, dan inline edit Brief / Requirement langsung di `?tahap=prd`                  | Pending |
| P3-QA-1 | `RichTextEditor.test.tsx`, `FeatureStagePanels.test.tsx`, `TaskDetailDrawer.test.tsx`, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` | Menambah tes snippet tabel/grafik/diagram/callout, tes matriks PRD & inline editing, serta update dokumentasi Atomic Design & SDLC                                                  | Pending |

## 3. Pemeriksaan yang dijalankan

Dicatat bersama hasil run aktual di [testing.md](../testing.md).

## 4. Deviasi dari rencana

| Deviasi   | Alasan | Masih dalam scope? | Persetujuan baru? |
| --------- | ------ | ------------------ | ----------------- |
| Tidak ada | —      | ya                 | tidak             |

## 5. Hasil

- Tier PR: Tier 1 (`node scripts/checkTier.mjs --base origin/main` — nol file Tier 2).
- Lanjut ke [testing.md](../testing.md) untuk verifikasi akhir & CI.
