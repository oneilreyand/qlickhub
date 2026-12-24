# TEST-CASE-LIST-REQUESTS — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan"); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, PERF-001, UI-001, AI-020

Jalur: **Standar** (WRA 5/16 — API dan web (1), satu field kontrak opsional (1), empat halaman (2),
bukti PostgreSQL dan browser (1); tanpa data, migrasi, aturan akses, atau layanan luar (0)).

## 1. Peta phase

| Phase | Tujuan                                             | AC                                                     | WRA  | Bergantung pada | Status          |
| ----- | -------------------------------------------------- | ------------------------------------------------------ | ---- | --------------- | --------------- |
| P1    | Daftar hemat permintaan dan "Coba Lagi" yang benar | AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2, AC-2.3, AC-3.1 | 5/16 | —               | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Daftar hemat permintaan dan "Coba Lagi" yang benar

| Task ID | Layer | Pekerjaan                                           | File/path                                                                                                                 | AC                             | Bukti selesai                                |
| ------- | ----- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------- |
| P1-BE-1 | BE    | Kirim AC revisi yang berlaku bersama daftar         | `packages/contracts/src/testManagement.ts`, `apps/api/src/modules/testManagement/internal/testCaseService.ts`             | AC-1.1, AC-1.2                 | Integration test (E3)                        |
| P1-FE-1 | FE    | Pakai AC dari daftar; muat ulang hanya yang berubah | `apps/web/src/pages/QaSubtaskWorkSection.tsx`, `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`       | AC-1.3, AC-2.1, AC-2.2, AC-2.3 | Component test (E2), pengukuran browser (E3) |
| P1-FE-2 | FE    | "Coba Lagi" memuat ulang                            | `apps/web/src/pages/TestCaseNewPage.tsx`, `TestCaseEditPage.tsx`, `TestCaseRunPage.tsx`                                   | AC-3.1                         | Component test (E2)                          |
| P1-QA-1 | QA    | Uji API dan halaman                                 | `qaDeskBackendB1Integration.test.ts`, `QaSubtaskWorkPage.test.tsx`, `TestCaseEditPage.test.tsx`, `TestCasePages.test.tsx` | semua                          | [testing.md](testing.md)                     |

## 3. Stop condition

Berhenti bila perlu mengubah batas permintaan, aturan aktivasi, atau hak akses.
