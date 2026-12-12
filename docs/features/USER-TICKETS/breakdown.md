# USER-TICKETS — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui — G3 Owner (reyand), 2026-12-09 ("ok kerjakan semua sekaligus"; Approval Window TK-P1)
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, AUTH-013

## Aturan pemecahan

Satu phase = satu hasil yang bisa dilihat user; WRA ≤ 8/16; BE dan FE dipisah per task. Jalur: Penuh
(migrasi, role baru, data pribadi, ADR 049).

## 1. Peta phase

```mermaid
flowchart LR
  B1["BUG-SOURCES BI-P1"] --> T1["TK-P1 Tiket + role support"]
  B2["BUG-SOURCES BI-P2"] --> T2
  T1 --> T2["TK-P2 Jadikan bug / gabung"] --> T3["TK-P3 Riwayat + catatan"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)                                                     | AC                                     | WRA  | Bergantung pada            | Status                                           |
| ----- | ----------------------------------------------------------------------------------------- | -------------------------------------- | ---- | -------------------------- | ------------------------------------------------ |
| TK-P1 | Support mencatat dan melihat tiket; role `support`                                        | AC-1.1, AC-2.1, AC-2.2, AC-3.1, AC-4.1 | 8/16 | BUG-SOURCES BI-P1, ADR 049 | Rilis (#165)                                     |
| TK-P2 | QA menjadikan tiket bug atau menggabungkannya; tiket selesai saat perbaikan terverifikasi | AC-3.2, AC-4.2, AC-5.1–AC-5.3          | 8/16 | TK-P1, BUG-SOURCES BI-P2   | Kandidat teruji ([PHASE-02](phases/PHASE-02.md)) |
| TK-P3 | Riwayat append-only dan catatan balasan                                                   | AC-6.1                                 | 5/16 | TK-P1                      | Kandidat teruji ([PHASE-03](phases/PHASE-03.md)) |

## 2. Task per phase

### Phase TK-P1 — Tiket + role support

| Task ID | Layer | Pekerjaan                                                         | File/path perkiraan             | AC                     | Bukti selesai                       | Assignee |
| ------- | ----- | ----------------------------------------------------------------- | ------------------------------- | ---------------------- | ----------------------------------- | -------- |
| P1-BE-1 | BE    | Migrasi role `support`, `support_tickets`, `ticket_events`        | `apps/api/src/db/migrations/`   | AC-1.1, AC-2.1         | Clean migrate + down (E3)           | Claude   |
| P1-BE-2 | BE    | Modul `tickets` (buat, daftar, detail, status)                    | `apps/api/src/modules/tickets/` | AC-2.x, AC-3.1, AC-4.1 | Integration 201/403 + transisi (E3) | Claude   |
| P1-BE-3 | BE    | Tolak `support` di semua modul non-tiket                          | middleware role                 | AC-1.1                 | Matriks 403 per modul (E3)          | Claude   |
| P1-FE-1 | FE    | `/tickets` daftar + form + detail; peran `support` di Tim & Akses | `pages/`, `features/tickets/`   | AC-2.1, AC-3.1         | Component + phone/desktop (E2/E4)   | Claude   |

### Phase TK-P2 — Jadikan bug / gabung

| Task ID | Layer | Pekerjaan                                                                 | File/path perkiraan                    | AC                     | Bukti selesai              | Assignee |
| ------- | ----- | ------------------------------------------------------------------------- | -------------------------------------- | ---------------------- | -------------------------- | -------- |
| P2-BE-1 | BE    | `to-bug`, `link-bug`, Feature penampung, ringkasan tiket di bug (redaksi) | `modules/tickets/`, `modules/bugs/`    | AC-3.2, AC-5.x         | Integration + redaksi (E3) | Claude   |
| P2-BE-2 | BE    | Status `resolved` hanya bila bug verified + rilis                         | `modules/tickets/`                     | AC-4.2                 | Integration (E3)           | Claude   |
| P2-FE-1 | FE    | Modal Jadikan bug/Gabung; ringkasan tiket di halaman bug                  | `features/tickets/`, `BugWorkPage.tsx` | AC-5.1, AC-5.2, AC-3.2 | Component + E2E (E4)       | Claude   |

### Phase TK-P3 — Riwayat + catatan

| Task ID | Layer | Pekerjaan               | File/path perkiraan | AC     | Bukti selesai                           | Assignee |
| ------- | ----- | ----------------------- | ------------------- | ------ | --------------------------------------- | -------- |
| P3-BE-1 | BE    | `notes` append-only     | `modules/tickets/`  | AC-6.1 | Integration: tidak bisa ubah/hapus (E3) | Claude   |
| P3-FE-1 | FE    | Timeline + form catatan | `features/tickets/` | AC-6.1 | Component (E2)                          | Claude   |

## 3. Risiko lintas phase

| Risiko                             | Phase | Mitigasi / rollback                            |
| ---------------------------------- | ----- | ---------------------------------------------- |
| Role `support` lolos ke modul lain | TK-P1 | Daftar putih role per modul + matriks test 403 |
| Data pelapor bocor ke Developer/PO | TK-P2 | Serializer terpisah + test redaksi             |
| Feature penampung dibuat ganda     | TK-P2 | Penanda unik per Workspace + test konkuren     |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                          | Kapan akan diminta  |
| ----- | ------------------------------------------------------- | ------------------- |
| TK-P1 | ADR 049 belum Accepted; U3 (kolom kontak) belum dijawab | Sebelum mulai TK-P1 |
| TK-P1 | Migrasi enum role di Production (Tier 2)                | Saat PR TK-P1       |
