# BUG-SOURCES — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui — G3 Owner (reyand), 2026-12-08 (Approval Window BI-P1)
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, AUTH-013

## Aturan pemecahan

Satu phase = satu hasil yang bisa dilihat user dan bisa di-merge sendiri; WRA ≤ 8/16; BE dan FE dipisah
per task; migrasi hanya di BI-P1. Jalur: Penuh (migrasi + perubahan otorisasi + ADR 048).

## 1. Peta phase

```mermaid
flowchart LR
  P1["BI-P1 Asal bug + Dev mencatat"] --> P2["BI-P2 Antrean triase"] --> P3["BI-P3 Bug Hub lintas sumber"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)            | AC                                   | WRA  | Bergantung pada  | Status          |
| ----- | ------------------------------------------------ | ------------------------------------ | ---- | ---------------- | --------------- |
| BI-P1 | Developer mencatat temuan; setiap bug punya asal | AC-1.1–AC-1.3, AC-2.1–AC-2.3, AC-4.2 | 8/16 | ADR 048 Accepted | Rilis (PR #163) |
| BI-P2 | QA menerima/menolak bug di antrean triase        | AC-3.1–AC-3.4                        | 7/16 | BI-P1            | Kandidat teruji |
| BI-P3 | Daftar bug lintas sumber dan Workspace           | AC-4.1                               | 6/16 | BI-P2            | Kandidat teruji |

## 2. Task per phase

### Phase BI-P1 — Asal bug + Developer mencatat

| Task ID | Layer | Pekerjaan                                                                                                              | File/path perkiraan                               | AC                    | Bukti selesai                               | Assignee |
| ------- | ----- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------- | ------------------------------------------- | -------- |
| P1-BE-1 | BE    | Migrasi `source`, `release_id`, enum, CHECK bersyarat + backfill                                                       | `apps/api/src/db/migrations/`, `db/models/bug.ts` | AC-1.1, AC-1.3        | Clean migrate + down + read-back (E3)       | Claude   |
| P1-BE-2 | BE    | `createBug` untuk Developer (`dev_finding`, `needs_triage`), validasi `releaseId`; antrean tidak memuat `needs_triage` | `modules/bugs/`, `modules/workQueue/`             | AC-1.2, AC-2.1–AC-2.3 | Integration 201/403/400 (E3)                | Claude   |
| P1-FE-1 | FE    | Form "Catat bug" di halaman Subtask                                                                                    | `pages/SubtaskWorkPage.tsx`, organism baru        | AC-4.2                | Component test + phone/desktop (E2/E4)      | Claude   |
| P1-QA-1 | QA    | Regresi gate readiness + alur QA lama                                                                                  | —                                                 | AC-1.1, AC-3.4        | Suite `bugs`, `releaseDecisions` hijau (E3) | Claude   |

### Phase BI-P2 — Antrean triase

| Task ID | Layer | Pekerjaan                                                   | File/path perkiraan                                           | AC             | Bukti selesai                   | Assignee |
| ------- | ----- | ----------------------------------------------------------- | ------------------------------------------------------------- | -------------- | ------------------------------- | -------- |
| P2-BE-1 | BE    | `POST …/bugs/:id/triage`, activity, gate abaikan `rejected` | `modules/bugs/`, `releaseDecisions/readinessGateEvaluator.ts` | AC-3.1–AC-3.4  | Integration + regresi gate (E3) | Claude   |
| P2-FE-1 | FE    | Panel triase + tab "Perlu triase"                           | `features/bugs/`                                              | AC-3.1, AC-3.2 | Component test (E2)             | Claude   |
| P2-QA-1 | QA    | UAT triase tiga hasil                                       | —                                                             | AC-3.x         | E4                              | QA       |

### Phase BI-P3 — Bug Hub lintas sumber

| Task ID | Layer | Pekerjaan                                   | File/path perkiraan    | AC     | Bukti selesai                         | Assignee |
| ------- | ----- | ------------------------------------------- | ---------------------- | ------ | ------------------------------------- | -------- |
| P3-BE-1 | BE    | `GET /v1/me/bugs` lintas Workspace + filter | `modules/bugs/`        | AC-4.1 | Integration + redaksi `AUTH-013` (E3) | Claude   |
| P3-FE-1 | FE    | Halaman `/bugs` + navigasi "Bug & Tiket"    | `pages/BugHubPage.tsx` | AC-4.1 | Component + E2E desktop/ponsel (E4)   | Claude   |

## 3. Risiko lintas phase

| Risiko                           | Phase        | Mitigasi / rollback                                                       |
| -------------------------------- | ------------ | ------------------------------------------------------------------------- |
| CHECK bersyarat menolak bug lama | BI-P1        | Backfill sebelum CHECK; uji migrasi pada salinan data dev; down migration |
| Gate rilis berubah tanpa sengaja | BI-P1, BI-P2 | Test regresi `unverified_bugs` per status                                 |
| Developer membuat spam bug       | BI-P1        | Triase wajib; Bug Hub menampilkan pencatat                                |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition              | Kapan akan diminta                     |
| ----- | --------------------------- | -------------------------------------- |
| BI-P1 | ADR 048 belum Accepted      | Sebelum mulai BI-P1                    |
| BI-P1 | Migrasi Production (Tier 2) | Saat PR BI-P1 (label `owner-approved`) |
