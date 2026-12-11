# USER-TICKETS — Tahap 5: Test & Review

**Status:** Berjalan — TK-P1 kandidat teruji, menunggu verifier G5
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, TBD

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI                               | API/PostgreSQL                                                                                                   | UAT/runtime                                                               | Status   |
| ------ | ----- | ---------------- | -------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| AC-1.1 | P1    | E3               | E4             | —                                     | `ticketApiIntegration` AC-1.1 (10 route 403 untuk `support`, Bug Hub kosong, POST bug 403, Subtask assignee 400) | E2E `user-tickets.spec`: Support diarahkan ke `/tickets`, `GET tasks` 403 | Kandidat |
| AC-2.1 | P1    | E3               | E4             | `TicketList.test` (CreateTicketModal) | `ticketApiIntegration` AC-2.1 (nomor 1–7, paralel unik, per Workspace, read-back, event `created`, 400)          | E2E desktop + ponsel                                                      | Kandidat |
| AC-2.2 | P1    | E3               | E3             | —                                     | `ticketApiIntegration` AC-2.2 (Dev/PO 403 tanpa baris)                                                           | —                                                                         | Kandidat |
| AC-3.1 | P1    | E3 + E4          | E4             | `TicketList.test`                     | `ticketApiIntegration` AC-3.1 (default terbuka, hitungan, filter kanal, cari nama/nomor)                         | E2E desktop + ponsel                                                      | Kandidat |
| AC-4.1 | P1    | E3               | E4             | —                                     | `ticketApiIntegration` AC-4.1 (409 lompat, 409 resolved, 400 tanpa alasan, closed final, trigger append-only)    | E2E: Mulai tinjau                                                         | Kandidat |

## 2. Outcome pemeriksaan

| Perintah / observasi | Environment | Exit code | Pass / fail / skip / warn | AC  | Outcome                  | Tindak lanjut |
| -------------------- | ----------- | --------- | ------------------------- | --- | ------------------------ | ------------- |
|                      |             |           |                           |     | sukses / gagal / blocked |               |

Kegagalan tidak dihapus dari tabel. Tindak lanjut: perbaiki & ulang, Bug, re-plan, atau Blocked.

## 3. Bukti UI (bila UI berubah)

| Layar / state | Phone | Tablet | Desktop | Keyboard & a11y | Link screenshot        |
| ------------- | ----- | ------ | ------- | --------------- | ---------------------- |
|               |       |        |         |                 | `docs/screenshots/...` |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope | Temuan | Status                            |
| --------------------------- | -------------- | ------ | --------------------------------- |
| Reuse / DRY                 |                |        | resolved / follow-up / none found |
| Duplikasi / tumpang tindih  |                |        |                                   |
| Kode usang / tidak terpakai |                |        |                                   |
| Boundary & best practice    |                |        |                                   |
| Bukti regresi               |                |        |                                   |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil                                              | AC terdampak / gap |
| ----- | -------------------------- | ----------------------------- | -------------------------------------------------- | ------------------ |
| P1    |                            |                               | Accepted / Accepted with gaps / Rejected / Blocked |                    |

Gap yang diterima harus disetujui eksplisit dan dicatat di [release.md](release.md).
