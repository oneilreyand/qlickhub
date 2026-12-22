# TASK-DESCRIPTION-LIMIT — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-22 ("ok jalankan"); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, CONTRACT-001, UI-001, AI-020

Jalur: **Standar** (WRA 5/16 — FE dan kontrak/skema MCP (1), kontrak bersama berubah dan kompatibel
(1), beberapa editor (1), bukti PostgreSQL dan browser (2); tanpa migrasi, otorisasi, atau layanan
luar (0)).

Usulan di chat menyebut Quick Card. Aturan Quick Card tidak mengizinkan perubahan kontrak bersama,
jadi catatannya memakai jalur Standar dengan scope yang sama.

## 1. Peta phase

| Phase | Tujuan                                                      | AC                                     | WRA  | Bergantung pada | Status          |
| ----- | ----------------------------------------------------------- | -------------------------------------- | ---- | --------------- | --------------- |
| P1    | Deskripsi sampai 20.000 karakter dengan batas yang terlihat | AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2 | 5/16 | —               | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Batas deskripsi

| Task ID | Layer   | Pekerjaan                                                 | File/path                                                                                                                                                                                    | AC                    | Bukti selesai             |
| ------- | ------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------- |
| P1-BE-1 | Kontrak | `TASK_DESCRIPTION_MAX_LENGTH` untuk create/update dan MCP | `packages/contracts/src/task.ts`, `mcpWrite.ts`                                                                                                                                              | AC-1.1, AC-1.2        | Test kontrak (E2)         |
| P1-BE-2 | BE      | Skema tool MCP memakai konstanta yang sama                | `apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts`                                                                                                                                      | AC-1.1                | Integration test MCP (E3) |
| P1-FE-1 | FE      | Penghitung, pesan, dan blokir simpan di semua editor      | `atoms/CharacterCount.tsx`, `atoms/Textarea.tsx`, `molecules/RichTextEditor.tsx`, `molecules/SubtaskDescriptionEditor.tsx`, `CreateSubtaskModal.tsx`, `TaskDetailDrawer.tsx`, `taskDetail/*` | AC-2.1                | Component test + browser  |
| P1-FE-2 | FE      | Pesan galat panjang teks                                  | `apps/web/src/lib/api/lengthLimitMessages.ts`, `apiClient.ts`                                                                                                                                | AC-2.2                | Unit test (E2)            |
| P1-QA-1 | QA      | Integration test HTTP dan E2E browser                     | `taskDescriptionLimitApiIntegration.test.ts`, `task-description-limit.spec.ts`                                                                                                               | AC-1.1–AC-1.3, AC-2.1 | E3, E4                    |

## 3. Stop condition

Berhenti bila perlu migrasi, mengubah otorisasi, menaikkan batas badan permintaan, atau mengubah
batas kolom lain.
