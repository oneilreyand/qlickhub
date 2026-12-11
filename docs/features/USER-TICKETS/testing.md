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

| Perintah / observasi                                                                                                                                                                                                | Environment                                                      | Exit code                                                                            | Pass / fail / skip / warn              | AC                     | Outcome | Tindak lanjut                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------- | ---------------------- | ------- | ------------------------------------------------ |
| Smoke Production, akun Owner: `/tickets`, catat Tiket #1, Baru → Ditinjau → Ditutup dengan alasan, undang `support`                                                                                                 | qlickhub.vercel.app, workspace `essential`, 2026-12-11 19:38 WIB | —                                                                                    | lulus                                  | AC-2.1, AC-3.1, AC-4.1 | sukses  | Tiket #1 judul "[SMOKE TEST] … abaikan", ditutup |
| Smoke Production, akun Support: menu hanya Tiket User; `/work`, `/my-tasks`, `/members`, `/leader-hub`, `/requirements`, `/bugs` → `/tickets`; API tasks/bugs 403, tickets 200; catat Tiket #2 → Ditinjau → Ditutup | qlickhub.vercel.app, 2026-12-11 23:20 WIB                        | —                                                                                    | lulus                                  | AC-1.1, AC-2.1, AC-4.1 | sukses  | Temuan UX → P1-FE-2                              |
| P1-FE-2: `npx vitest run` TicketList + NotFoundPage + organisms                                                                                                                                                     | jsdom                                                            | 0                                                                                    | lulus                                  | AC-2.1                 | sukses  | —                                                |
| P1-FE-2: `npm --prefix apps/web run test:e2e -- specs/user-tickets.spec.ts` (Simpan kosong → 3 × "Wajib diisi", 404 → halaman utama → `/tickets`, petunjuk alasan tutup)                                            | Chromium desktop + ponsel, DB sekali pakai                       | 0 (setelah 2 run gagal: label 404 sebelum Workspace dimuat; hitungan teks pengantar) | 2 pass                                 | AC-1.1, AC-2.1, AC-4.1 | sukses  | —                                                |
| P1-FE-2: `npm run validate` (docs, docsys, tier, theme, lint) + `tsc --noEmit` contracts/api/web + `sdlc:check`; `npx vitest run` apps/web                                                                          | lokal                                                            | 0                                                                                    | lint 0 error; vitest 991 pass / 0 fail | —                      | sukses  | —                                                |

Kegagalan tidak dihapus dari tabel. Tindak lanjut: perbaiki & ulang, Bug, re-plan, atau Blocked.

## 3. Bukti UI (bila UI berubah)

| Layar / state | Phone | Tablet | Desktop | Keyboard & a11y | Link screenshot        |
| ------------- | ----- | ------ | ------- | --------------- | ---------------------- |
|               |       |        |         |                 | `docs/screenshots/...` |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                                                                                                       | Temuan                                                                                                                          | Status                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Reuse / DRY                 | label severity/kanal/status di `apps/web`                                                                                            | Label tiket memakai `lib/utils/bugLabels.ts` yang sama dengan bug; role `support` lewat `requireWorkspaceMember` yang sudah ada | none found                                    |
| Duplikasi / tumpang tindih  | pola `Select`/`Input` + id dari label                                                                                                | Id `kanal` bentrok antara filter halaman dan modal (ditemukan E2E)                                                              | resolved — id eksplisit di modal dan filter   |
| Kode usang / tidak terpakai | diff TK-P1 + P1-FE-2                                                                                                                 | `ticket_bug_links`, `tasks.system_kind` dibuat tapi baru dipakai TK-P2                                                          | follow-up — TK-P2                             |
| Boundary & best practice    | deny-by-default `support` (`workspacePolicy`, `requireActiveMember`), trigger append-only `ticket_events`, CHECK status/close_reason | Support ditolak di semua route non-tiket; transisi dipaksa server                                                               | none found                                    |
| Bukti regresi               | suite API, web, contracts penuh; E2E CI                                                                                              | Seed E2E tiket gagal di CI karena spec lain menutup pool Sequelize                                                              | resolved — fixture worker-scoped (`384db3f3`) |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil                                              | AC terdampak / gap |
| ----- | -------------------------- | ----------------------------- | -------------------------------------------------- | ------------------ |
| P1    |                            |                               | Accepted / Accepted with gaps / Rejected / Blocked |                    |

Gap yang diterima harus disetujui eksplisit dan dicatat di [release.md](release.md).
