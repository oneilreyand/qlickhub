# USER-TICKETS — Tahap 6: Release & Close

**Status:** Menunggu keputusan — TK-P1 sudah di Production (2026-12-11); menunggu verifier G5, QA sign-off, dan keputusan rilis PO
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003, TBD

## 1. Merge dan deploy

| Phase | PR                   | Tier | File Tier 2                                    | Merge commit   | Memicu deploy Production?           | Deployment ID / waktu                                                  |
| ----- | -------------------- | ---- | ---------------------------------------------- | -------------- | ----------------------------------- | ---------------------------------------------------------------------- |
| P1    | #165                 | 2    | 6 file (label `owner-approved` dipasang Owner) | `6d85cbfa`     | ya — Vercel auto-deploy dari `main` | 2026-12-11 18:54 WIB; bundle baru live 18:57 WIB (chunk `TicketsPage`) |
| P1 UX | `fix/ticket-form-ux` | 1    | —                                              | menunggu merge | ya                                  | —                                                                      |

Migrasi Production `20261209000106-create-support-tickets` diterapkan **sebelum** merge (ADR-039),
2026-12-11 lewat Supabase SQL Editor (project `qlickhub`, branch `main`/PRODUCTION): SQL setara isi
migrasi + baris `SequelizeMeta`, tanpa RLS (sama dengan tabel lain). Dicek setelahnya: tabel
`support_tickets`, `ticket_events`, `ticket_bug_links`, kolom `tasks.system_kind`, nilai role
`support`. Gerbang CI "Production migrations applied before merge" hijau.

Bila merge ke `main` otomatis men-deploy Production, catat di sini dan pastikan persetujuan deploy
tercakup (lihat ADR-029 butir 5).

## 2. Verifikasi di environment target

| AC           | Environment | Observasi / perintah                                                                                                                                                                                                            | Level | Hasil |
| ------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| AC-1.1       | Production  | Akun Support (reyand.oneil@assist.id) di `essential`: menu hanya Tiket User; `/work`, `/my-tasks`, `/members`, `/leader-hub`, `/requirements`, `/bugs` → `/tickets`; `GET …/tasks` 403, `GET …/bugs` 403 (2026-12-11 23:20 WIB) | E4    | lulus |
| AC-2.1       | Production  | Owner catat Tiket #1, Support catat Tiket #2; nomor urut per Workspace, riwayat "mencatat tiket"                                                                                                                                | E4    | lulus |
| AC-2.2       | Production  | Tidak diobservasi di Production (Developer/PO 403 dibuktikan di integrasi)                                                                                                                                                      | E3    | —     |
| AC-3.1       | Production  | `/tickets` tab Terbuka/Semua, filter status/severity/kanal, empty state; `GET …/tickets` 200 sebagai Support                                                                                                                    | E4    | lulus |
| AC-4.1       | Production  | Baru → Ditinjau → Ditutup dengan alasan, oleh Owner (#1) dan Support (#2); setiap perubahan di riwayat                                                                                                                          | E4    | lulus |
| `/v1/health` | Production  | `connected`, migrasi terakhir `20261209000106`, 90 migrasi (19:32 WIB, setelah password DB diganti)                                                                                                                             | E4    | lulus |

Data uji: Tiket #1 dan #2 berjudul "[SMOKE TEST] … abaikan", sudah ditutup dengan alasan. Akun
reyand.oneil@assist.id tetap berperan Support di `essential` sampai Owner mengubahnya.

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                                                                                                                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA sign-off        | Menunggu                                                                                                                                                                                                                                                                               |
| Keputusan rilis PO | Menunggu                                                                                                                                                                                                                                                                               |
| Gap yang diterima  | Usulan: (0) verifier G5: notifikasi diskusi Task masih bisa sampai ke anggota `support` — usul diperbaiki sebelum G6, bukan diterima; (1) AC-3.2, AC-4.2, AC-5.x, AC-6.1 milik TK-P2/TK-P3; (2) Admin belum bisa reset password anggota `support` (PHASE-01 §4) — menunggu persetujuan |
| Rollback plan      | Revert merge #165 di `main` (Vercel deploy ulang otomatis). Tabel baru boleh tetap ada; `down` migrasi menolak bila sudah ada data, jadi data tiket tidak hilang tanpa keputusan. Pelaksana: Owner                                                                                     |

## 4. Metrik sukses (dari problem.md)

| Metrik | Baseline | Target | Hasil setelah rilis | Kapan diukur ulang |
| ------ | -------- | ------ | ------------------- | ------------------ |
|        |          |        |                     |                    |

## 5. Checklist penutupan

- [ ] Report di `docs/reports/<FEATURE-ID>_<YYYY-MM-DD>.md` memakai `AGENT_REPORT_TEMPLATE.md`
- [ ] Stage Tracker di [README.md](README.md) diperbarui
- [ ] `docs/features/FEATURE_CATALOG.md` diperbarui
- [ ] SSoT/ADR terdampak sudah sesuai implementasi
- [ ] `TODO.md` → Done dan dipindah ke arsip
- [ ] Follow-up/Bug tertaut, tidak dibiarkan di catatan bebas
