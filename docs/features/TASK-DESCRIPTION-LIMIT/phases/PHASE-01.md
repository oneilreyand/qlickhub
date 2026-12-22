# TASK-DESCRIPTION-LIMIT — Tahap 4: Build Phase 01 — Batas deskripsi

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2
**Applicable Policy IDs:** CONTRACT-001, UI-001, UI-003, TEST-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Task ID                          | TASK-DESCRIPTION-LIMIT P1                                                                                                                                    |
| Branch / baseline commit         | `feat/task-description-limit` @ `471b4285`                                                                                                                   |
| File/path yang diizinkan         | Lihat [breakdown](../breakdown.md) §2, test terkait, dokumen Feature ini, `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `docs/features/FEATURE_CATALOG.md`, `TODO.md` |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2: tunggu label `owner-approved`); tanpa merge dan tanpa auto-merge oleh agent                                 |
| Pemeriksaan yang akan dijalankan | typecheck, lint, test kontrak, suite API di PostgreSQL bersih, suite web, E2E browser, build web, `npm run validate`, `sdlc:check`                           |
| Risiko & recovery                | Respons dan riwayat aktivitas lebih besar; recovery: revert commit                                                                                           |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                             |
| Disetujui                        | Owner melalui chat, 2026-12-22 ("ok jalankan") atas usulan batas 20.000, penghitung, pesan galat, dan PR                                                     |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                               | Ringkasan                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| P1-BE-1 | `packages/contracts/src/task.ts`, `mcpWrite.ts` dan test-nya                                                                                                                                               | Satu konstanta untuk API dan MCP                          |
| P1-BE-2 | `apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts`, `mcpP12TaskReadinessPostgresIntegration.test.ts`                                                                                                  | Skema tiga tool memakai konstanta                         |
| P1-FE-1 | `CharacterCount.tsx` (baru), `Textarea.tsx`, `RichTextEditor.tsx`, `SubtaskDescriptionEditor.tsx`, `CreateSubtaskModal.tsx`, `TaskDetailDrawer.tsx`, `FeatureStagePanels.tsx`, `TaskDetailOverviewTab.tsx` | Penghitung, `aria-invalid`, simpan nonaktif di atas batas |
| P1-FE-2 | `lengthLimitMessages.ts` (baru), `apiClient.ts`                                                                                                                                                            | Pesan galat menyebut kolom dan batas                      |
| P1-QA-1 | `taskDescriptionLimitApiIntegration.test.ts`, `task-description-limit.spec.ts`                                                                                                                             | Bukti PostgreSQL dan browser                              |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Jalur dokumen naik dari Quick Card ke Standar; alasannya di [breakdown](../breakdown.md).
