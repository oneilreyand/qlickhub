# LEGACY-AI-GENERATOR-REMOVAL — Tahap 4: Build Phase 01 — Hapus endpoint generator lama

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-2.1, AC-3.1
**Applicable Policy IDs:** AI-001, CONTRACT-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task ID                          | LEGACY-AI-GENERATOR-REMOVAL P1                                                                                                                                                                                                                   |
| Branch / baseline commit         | `feat/remove-legacy-ai-generator` di atas `feat/single-feature-entry` (baseline awal `7e13a73a`, di-rebase ke `824e1008` setelah bukti E2E SINGLE-FEATURE-ENTRY dicatat)                                                                         |
| File/path yang diizinkan         | Lihat [breakdown](../breakdown.md) §2, dokumen Feature ini, `docs/features/AI_TASK_GENERATOR_MODAL.md`, `docs/features/FEATURE_CATALOG.md`, `docs/features/SIMPLE-UI-DELIVERY-FLOW/contracts.md`, `quality/doc-baseline.json` (hanya `--shrink`) |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2: tunggu label `owner-approved`); tanpa merge oleh agent                                                                                                                                          |
| Pemeriksaan yang akan dijalankan | typecheck, test kontrak, suite API di PostgreSQL bersih, eslint, docs:check, docs:completeness, sdlc:check                                                                                                                                       |
| Risiko & recovery                | Pemanggil luar akan menerima 404; recovery: revert commit                                                                                                                                                                                        |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                                                                                                                 |
| Disetujui                        | Owner melalui chat, 2026-12-14 ("kerjakan sisanya")                                                                                                                                                                                              |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                                                                                                                 | Ringkasan                    |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| P1-BE-1 | `apps/api/src/app.ts`; hapus `aiTaskGeneratorRoutes.ts`, `aiTaskGeneratorController.ts`, `aiTaskGeneratorService.ts`, `geminiClient.ts`, `__tests__/aiTaskGeneratorIntegration.test.ts`, `__tests__/geminiClient.test.ts`; tambah `__tests__/legacyAiGeneratorRemovedApiIntegration.test.ts` | Route lama dilepas; test 404 |
| P1-BE-2 | `packages/contracts/src/aiTaskGenerator.ts`, `contracts.test.ts`                                                                                                                                                                                                                             | Hanya skema writer bersama   |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Tidak ada.
