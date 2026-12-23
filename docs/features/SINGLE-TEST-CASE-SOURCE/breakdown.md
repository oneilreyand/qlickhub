# SINGLE-TEST-CASE-SOURCE — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalakan"); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, QA-001, QA-002, AI-020

Jalur: **Standar** (WRA 8/16 — lapisan (2), data/migrasi (2), contract (1), ketersinggungan (1),
validasi (1), eksternal/pemakai tool MCP (1); requirement (0), authorization (0)).

## 1. Peta phase

| Phase | Tujuan                | AC                                             | WRA  | Bergantung pada | Status          |
| ----- | --------------------- | ---------------------------------------------- | ---- | --------------- | --------------- |
| P1    | Satu sumber Test Case | AC-1.1, AC-1.2, AC-2.1, AC-2.2, AC-3.1, AC-3.2 | 8/16 | —               | Rilis (#283)    |
| P2    | Draf dapat dilengkapi | AC-4.1, AC-4.2, AC-4.3, AC-4.4                 | 5/16 | P1              | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Satu sumber Test Case

| Task ID | Layer | Pekerjaan                                                        | File/path                                                                                 | AC                     | Bukti selesai                          |
| ------- | ----- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------- |
| P1-BE-1 | BE    | Hapus route dan service tulis lama; laporan membaca `test_cases` | `apps/api/src/modules/traceability/**`                                                    | AC-1.1, AC-2.1, AC-2.2 | Integration test (E3)                  |
| P1-BE-2 | BE    | Hapus dua tool MCP dan skemanya                                  | `apps/api/src/modules/mcp/**`, `packages/contracts/src/{mcpWrite,traceability}.ts`        | AC-1.2                 | Integration test (E3)                  |
| P1-BE-3 | BE    | Migrasi 112 dan seed lokal                                       | `apps/api/src/db/migrations/20261223000112-*.cjs`, `apps/api/scripts/seedFullTestData.ts` | AC-3.1, AC-3.2         | Test migrasi di database terpisah (E3) |
| P1-FE-1 | FE    | Matriks hanya-baca; hapus pemanggil API lama                     | `QaTraceabilityMatrix.tsx`, `lib/api/traceabilityService.ts`                              | AC-1.1                 | Typecheck dan suite web (E2)           |
| P1-QA-1 | QA    | Suite API, kontrak, dan web                                      | —                                                                                         | semua                  | [testing.md](testing.md)               |

### Phase 2 — Draf dapat dilengkapi

Disetujui Owner melalui chat, 2026-12-23 ("boleh") atas usulan perbaikan setelah uji Production. WRA 5/16: lapisan (2), policy (1),
ketersinggungan (1), validasi (1). Tanpa migrasi dan tanpa perubahan kontrak.

| Task ID | Layer | Pekerjaan                               | File/path                                                                                      | AC             | Bukti selesai         |
| ------- | ----- | --------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------- | --------------------- |
| P2-BE-1 | BE    | Tolak aktivasi tanpa AC                 | `apps/api/src/modules/testManagement/internal/testCaseService.ts`                              | AC-4.1         | Integration test (E3) |
| P2-FE-1 | FE    | Pilih AC pada draf; tampilkan deskripsi | `TestCaseEditPage.tsx`, `TestCaseEditor.tsx`, `TestCaseRunView.tsx`, `TestCaseDescription.tsx` | AC-4.2, AC-4.3 | Unit + E2E (E3)       |
| P2-FE-2 | FE    | Kunci Aktifkan dan keadaan memuat       | `QaSubtaskWorkView.tsx`, `QaSubtaskWorkSection.tsx`                                            | AC-4.1, AC-4.4 | Unit + E2E (E3)       |

### Phase 3 — Impor hanya untuk QA

Dasar: "ok jalakan" (Owner, chat 2026-12-23) untuk impor khusus QA, dan butir 1.1 di
[REMAINING-WORK](../../plans/REMAINING_WORK_PHASES_PLAN.md) yang di-merge Owner lewat PR #289. WRA 6/16: lapisan (2), policy (1),
authorization (1), ketersinggungan (1), validasi (1). Tanpa migrasi dan tanpa perubahan bentuk kontrak.

| Task ID | Layer | Pekerjaan                                            | File/path                                                                                 | AC             | Bukti selesai         |
| ------- | ----- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------- | --------------------- |
| P3-BE-1 | BE    | Batasi impor untuk QA; riwayat tetap terbaca Planner | `testManagementPolicy.ts`, `testManagementRoutes.ts`, `testCaseImportService.ts`          | AC-5.1         | Integration test (E3) |
| P3-BE-2 | BE    | Test Case baru selalu draf                           | `internal/testCaseService.ts`, `testCaseImportService.ts`, `mcpWriteToolRegistrations.ts` | AC-5.2         | Integration test (E3) |
| P3-BE-3 | BE    | Mode perbarui memakai aturan halaman ubah            | `internal/testCaseService.ts` (`applyTestCaseUpdate`), `testCaseImportService.ts`         | AC-5.3, AC-5.4 | Integration test (E3) |
| P3-FE-1 | FE    | Pilihan perbarui dan keterangan draf di wizard impor | `TestCaseImportWizardModal.tsx`, `QaSubtaskWorkSection.tsx`                               | AC-5.2, AC-5.4 | Unit + E2E (E3)       |

## 3. Stop condition

Berhenti bila perubahan perlu memperluas hak akses, menghapus data lama, atau menyentuh gate rilis.
