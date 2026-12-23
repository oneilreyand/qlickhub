# BUG-VERIFY-WITH-EVIDENCE — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Menunggu persetujuan
**Gerbang:** G3 — disetujui oleh Owner saat PR rencana ini di-merge; sekaligus Approval Window untuk P1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, TEST-001

## 1. Peta phase

```mermaid
flowchart LR
    P1["P1: catatan verifikasi di server"] --> P2["P2: halaman bug dan antrean QA"]
    P1 --> P3["P3: tool MCP QA"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)                               | AC                                                                                     | WRA  | Bergantung pada                     | Status      |
| ----- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---- | ----------------------------------- | ----------- |
| P1    | Bug tanpa hasil uji bisa diverifikasi lewat API; tiket bisa selesai | AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2, AC-3.1, AC-3.2, AC-4.1, AC-4.2, AC-5.1, AC-5.2 | 8/16 | Migrasi di Production sebelum merge | Belum mulai |
| P2    | QA mengerjakannya dari Tugas Saya dan halaman bug                   | AC-6.1, AC-6.2, AC-7.1, AC-7.2                                                         | 7/16 | P1, PR #292                         | Belum mulai |
| P3    | Agent QA mencatat verifikasi                                        | AC-8.1                                                                                 | 3/16 | P1                                  | Belum mulai |

P1 dipisah dari web supaya WRA tidak melebihi 8. P1 tetap bisa diuji sendiri terhadap AC lewat API.

## 2. Task per phase

### Phase 1 — Catatan verifikasi di server

| Task ID | Layer | Pekerjaan                                                           | File/path perkiraan                                                                                     | AC                                    | Bukti selesai                                      | Assignee |
| ------- | ----- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------- | -------- |
| P1-BE-1 | BE    | Migrasi `bug_verifications` dan `bug_retest_attempts`               | `apps/api/src/db/migrations/`, `apps/api/src/db/models/`                                                | AC-2.2                                | Migrasi bersih, naik dan mundur, test trigger (E3) | Claude   |
| P1-BE-2 | BE    | Kontrak dan endpoint verifikasi dalam satu transaksi                | `packages/contracts/src/bug.ts`, `apps/api/src/modules/bugs/`                                           | AC-1.1–AC-1.3, AC-2.1, AC-3.1, AC-3.2 | Integration test per sumber dan per peran (E3)     | Claude   |
| P1-BE-3 | BE    | Test Case tindak lanjut lintas Feature untuk "Perbaikan production" | `apps/api/src/modules/bugs/internal/bugValidation.ts`                                                   | AC-4.1, AC-4.2                        | Integration test 200/400/409 (E3)                  | Claude   |
| P1-BE-4 | BE    | Pembaca `bug_retest_attempts` menerima attempt tanpa Test Result    | `bugRetest.ts`, `qaEvidenceCompletionGate.ts`, `personQueues.ts`, `qualityBoard.ts`, `leaderService.ts` | AC-5.1, AC-5.2                        | Integration test gate dan tiket (E3)               | Claude   |
| P1-FE   | FE    | N/A — riwayat lama tetap tampil; form di P2                         | —                                                                                                       | —                                     | —                                                  | —        |

WRA Phase 1: requirement 1 · lapisan 1 · data 2 · authorization 1 · contract 1 · ketersinggungan 1 ·
validasi 1 · eksternal 0 = **8/16**

### Phase 2 — Halaman bug dan antrean QA

| Task ID | Layer | Pekerjaan                                               | File/path perkiraan                                                                   | AC             | Bukti selesai                               | Assignee |
| ------- | ----- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------- | ------------------------------------------- | -------- |
| P2-BE-1 | BE    | Antrean retest dan notifikasi untuk bug tanpa hasil uji | `bugQueries.ts`, `bugRetest.ts`, `personQueues.ts`                                    | AC-6.1, AC-6.2 | Integration test antrean dan outbox (E3)    | Claude   |
| P2-FE-1 | FE    | `BugVerificationForm`, tombol, dan riwayat              | `apps/web/src/pages/BugWorkPage.tsx`, `apps/web/src/components/ui/organisms/myTasks/` | AC-7.1, AC-7.2 | Component test, E2E desktop dan ponsel (E3) | Claude   |
| P2-QA-1 | QA    | UAT satu bug production dan satu tiket di Production    | —                                                                                     | AC-7.1         | Observasi dengan akun QA (E4)               | QA       |

WRA Phase 2: requirement 1 · lapisan 2 · data 0 · authorization 1 · contract 0 · ketersinggungan 2 ·
validasi 1 · eksternal 0 = **7/16**

### Phase 3 — Tool MCP QA

| Task ID | Layer | Pekerjaan                                        | File/path perkiraan         | AC     | Bukti selesai             | Assignee |
| ------- | ----- | ------------------------------------------------ | --------------------------- | ------ | ------------------------- | -------- |
| P3-BE-1 | BE    | Tool verifikasi untuk QA dengan metadata ADR-052 | `apps/api/src/modules/mcp/` | AC-8.1 | Integration test MCP (E3) | Claude   |

WRA Phase 3: requirement 0 · lapisan 1 · data 0 · authorization 1 · contract 1 · ketersinggungan 0 ·
validasi 0 · eksternal 0 = **3/16**

## 3. Risiko lintas phase

| Risiko                                                   | Phase | Mitigasi / rollback                                                         |
| -------------------------------------------------------- | ----- | --------------------------------------------------------------------------- |
| Kode baru rilis sebelum migrasi terpasang                | P1    | Gerbang CI `migrations:prod:check`; Owner menjalankan migrasi sebelum merge |
| Pembaca lama menganggap setiap attempt punya Test Result | P1    | Lima pembaca diperiksa di P1-BE-4                                           |
| QA memakai jalur ini untuk melewati retest Test Case     | P1    | Ditolak 409 bila bug punya Test Run asal (AC-1.3)                           |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                   | Kapan akan diminta  |
| ----- | ------------------------------------------------ | ------------------- |
| P1    | Migrasi di Production dan label `owner-approved` | Setelah CI P1 hijau |
| P1–P3 | Merge ke `main` (men-deploy Production)          | Setiap PR           |
