# BUG-SOURCES — Laporan Penutupan G6 (2026-12-13)

## Task

BUG-SOURCES BI-P1–BI-P3 dan perbaikan triase (#167), program BUG-INTAKE-SLA.

## Outcome

Setiap bug punya asal (`dev_finding`, `qa_test`, `production`, `user_ticket`). Developer mencatat
temuannya sebagai `needs_triage`, QA/Owner/Admin men-triase (terima, duplikat, bukan bug), dan Bug Hub
`/bugs` menampilkan bug lintas sumber. Semua phase di Production; G6 diterima dengan gap.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Tahap 6 / G6, Jalur Penuh, [README](../features/BUG-SOURCES/README.md).
- **Work Readiness Assessment:** lihat [breakdown](../features/BUG-SOURCES/breakdown.md).
- **User plan approval:** G0–G3 Owner 2026-12-01 s.d. 2026-12-08; fix triase opsi A disetujui Owner
  2026-12-11; G6 didelegasikan Owner ke Claude lewat chat 2026-12-13, berlaku saat Owner me-merge PR
  penutupan.
- **Approval Window / high-risk decisions:** migrasi Production `20261208000105` sebelum merge #163.
- **Agent capability and access:** sama dengan USER-TICKETS (PostgreSQL lokal, suite, E2E di cloud;
  smoke Production lewat browser Owner).
- **AC-to-evidence matrix:** [testing.md](../features/BUG-SOURCES/testing.md) §1 dan
  [release.md](../features/BUG-SOURCES/release.md) §2.
- **Evidence outcomes:** testing.md §2, termasuk backfill yang dijalankan ulang (gap verifier 6).
- **Change Impact Map:** Cross-boundary — kolom `bugs.source`, status `needs_triage`/`rejected`,
  route triase, Bug Hub, `GET /v1/me/bugs`.
- **Decision Snapshot:** [solution.md](../features/BUG-SOURCES/solution.md), ADR-048.
- **Agent handoff and independent verification:** verifier terpisah 2026-12-12 "Accepted with gaps";
  gap (4) diperbaiki di #169, gap (6) ditutup, gap (7) diterima.
- **Quality review:** testing.md §4.
- **Cross-layer quality gates:** lihat testing.md.

## Source of truth and impact

- **Applicable SSoT:** feature folder BUG-SOURCES, ADR-048.
- **Policy IDs:** AUTH-013, QA-011, SDLC-001, RELEASE-001.
- **Data/interface impact:** kolom dan status baru di `bugs`; endpoint triase dan Bug Hub.
- **Authorization impact:** triase hanya QA/Owner/Admin; opsi triase tanpa akses Feature (#167).
- **Migration risk:** sudah diterapkan di Production 2026-12-08.

## Changed files

PR #163, #164, #167, #169 (gap verifier), dan PR penutupan ini (dokumen G6).

## Validation

- CI `main` hijau setelah #167; verifier 2026-12-12; backfill ulang 2 → `production`, 2 → `qa_test`.

## Risks or follow-up

- Triase dari layar Production oleh QA di luar Feature belum diobservasi.
- "+ Catat bug" di Bug Hub belum ada.

## Human decision summary

Fitur berjalan di Production; tidak ada keputusan Owner yang tersisa untuk BUG-SOURCES.

## TODO update

- BUG-INTAKE-SLA → `In progress` (BUG-SOURCES selesai).
