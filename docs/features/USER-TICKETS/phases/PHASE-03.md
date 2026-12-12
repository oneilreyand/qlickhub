# USER-TICKETS — Tahap 4: Build Phase 03 — Catatan dan balasan

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-6.1
**Applicable Policy IDs:** AI-009, AI-013, AUTH-017, DATA-005

## 1. Approval Window

Sama dengan [PHASE-02](PHASE-02.md) §1 (satu Approval Window untuk TK-P2 + TK-P3, Owner 2026-12-12).

## 2. Log perubahan

| Task    | File berubah                                                                                                      | Ringkasan                                                                                                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P3-BE-1 | `tickets/ticketService.ts` (`addNote`), `ticketController.ts`, `ticketRoutes.ts`, contracts `AddTicketNoteSchema` | `POST …/tickets/:number/notes` `{ kind: 'note' \| 'reply', body }` oleh Support/QA/Owner/Admin menulis event `note`/`reply` di `ticket_events`; trigger append-only (TK-P1) menolak ubah/hapus. |
| P3-FE-1 | `pages/TicketDetailPage.tsx`                                                                                      | Form "Catatan" (Catatan internal / Balasan ke user) dan riwayat yang menampilkan catatan, balasan, serta bug yang dibuat/digabung.                                                              |

## 3. Pemeriksaan

Dicatat di [testing.md](../testing.md).

## 4. Deviasi

| Deviasi                                                                     | Alasan                                                                   | Dalam scope? | Persetujuan baru? |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------ | ----------------- |
| Balasan tidak dikirim otomatis ke user; disalin manual lewat kanal aslinya. | Sesuai AC-6.1 ("disalin manual"); integrasi kanal di TICKET-INTEGRATION. | Ya           | Tidak             |

## 5. Hasil

- Satu PR dengan TK-P2.
