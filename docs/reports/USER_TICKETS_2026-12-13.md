# USER-TICKETS — Laporan Penutupan G6 (2026-12-13)

## Task

USER-TICKETS TK-P1–TK-P3 (program BUG-INTAKE-SLA): tiket keluhan user, role `support`, jadikan bug /
gabung ke bug, catatan dan balasan.

## Outcome

Support, QA, Owner, dan Admin mencatat dan mengikuti tiket keluhan user di `/tickets`. QA, Owner, dan
Admin menjadikan tiket bug `user_ticket` (Feature "Perbaikan production" otomatis) atau
menggabungkannya ke bug yang ada; pembaca bug melihat ringkasan tiket tanpa data pelapor. Tiket bisa
diselesaikan setelah semua bug tertautnya terverifikasi. Semua phase di Production; G6 diterima dengan
gap.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Tahap 6 / G6, Jalur Penuh, [README](../features/USER-TICKETS/README.md).
- **Work Readiness Assessment:** lihat [breakdown](../features/USER-TICKETS/breakdown.md).
- **User plan approval:** G0–G3 Owner 2026-12-01 s.d. 2026-12-09; G6 didelegasikan Owner ke Claude
  lewat chat 2026-12-13 ("aku ingin kamu yang bereskan semua"), berlaku saat Owner me-merge PR penutupan.
- **Approval Window / high-risk decisions:** Approval Window per phase di `phases/`; migrasi
  Production `20261209000106` dijalankan sebelum merge #165 (gerbang migrasi CI hijau).
- **Agent capability and access:** pelaksana dan verifier menjalankan PostgreSQL 16 lokal, suite
  API/web, dan E2E di cloud; smoke Production lewat browser yang sudah login milik Owner; push dan
  label `owner-approved` oleh Owner.
- **AC-to-evidence matrix:** lihat [testing.md](../features/USER-TICKETS/testing.md) §1 dan
  [release.md](../features/USER-TICKETS/release.md) §2. AC-1.1, AC-2.1, AC-3.1, AC-3.2, AC-4.1,
  AC-5.1, AC-5.2, AC-6.1: E4 Production. AC-2.2, AC-4.2, AC-5.3: E3.
- **Evidence outcomes:** semua tercatat di testing.md §2, termasuk kegagalan E2E seed (worker fixture)
  dan `validate` (satu model per file) yang sudah diperbaiki.
- **Change Impact Map:** Cross-boundary — tabel `support_tickets`, `ticket_events`,
  `ticket_bug_links`, kolom `tasks.system_kind`, role `support` di seluruh route (`AUTH-017`),
  notifikasi diskusi Task, Bug detail, UI `/tickets`.
- **Decision Snapshot:** [solution.md](../features/USER-TICKETS/solution.md), ADR-049 (butir 5 diubah
  2026-12-13 untuk deviasi AC-4.2).
- **Agent handoff and independent verification:** verifier terpisah P1 (2026-12-12) dan P2/P3
  (2026-12-13) — keduanya "Accepted with gaps"; gap ditutup atau diterima di release.md §3.
- **Quality review:** testing.md §4.
- **Cross-layer quality gates:** UI responsif dan Atomic dicek di P1 (#168); kueri tiket memakai
  indeks Workspace + nomor; tanpa N+1 di daftar (hitung tautan satu kueri).

## Source of truth and impact

- **Applicable SSoT:** feature folder USER-TICKETS, ADR-049, `POLICY_REGISTRY.md`.
- **Policy IDs:** AUTH-013, AUTH-017, DATA-005, QA-011, SDLC-001, RELEASE-001.
- **Data/interface impact:** endpoint `/v1/workspaces/:workspaceId/tickets…`; `BugWithContext.tickets`.
- **Authorization impact:** role `support` deny-by-default; hanya route tiket.
- **Migration risk:** sudah diterapkan di Production 2026-12-11.

## Changed files

PR #165, #168, #169, #170, dan PR penutupan ini (dokumen G6, teks tiket ditutup, test Support,
urutan riwayat).

## Validation

- CI `main` hijau setelah #170; verifier P2/P3: 23 test API + 124 test web, probe HTTP.
- Smoke Production 2026-12-11 (P1) dan 2026-12-13 15:47 WIB (P2/P3) lulus.

## Risks or follow-up

- Admin belum bisa reset password anggota `support`.
- Feature "Perbaikan production" belum diperlakukan sebagai Feature sistem di modul Task.
- Bug uji `d907e2b1` sudah dihapus dari Production (2026-12-14, persetujuan Owner).

## Human decision summary

Fitur berjalan di Production. Owner perlu tahu: syarat `release_id` untuk menyelesaikan tiket diganti
"semua bug tertaut terverifikasi" (diterima lewat delegasi; bisa dibatalkan saat review PR). Angka SLA
(U1) masih menunggu Owner.

## TODO update

- BUG-INTAKE-SLA → `In progress` (USER-TICKETS selesai; TICKET-SLA, integrasi, laporan belum).
