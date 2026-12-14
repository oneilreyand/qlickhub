# USER-TICKETS — Tahap 6: Release & Close

**Status:** Selesai — TK-P1–TK-P3 di Production; G6 diterima dengan gap (2026-12-13)
**Gerbang:** G6 — keputusan rilis oleh PO; label `owner-approved` oleh Owner untuk Tier 2
**Applicable Policy IDs:** AI-013, AI-020, RELEASE-001, RELEASE-002, DOC-003, AUTH-017

## 1. Merge dan deploy

| Phase     | PR   | Tier | File Tier 2                                    | Merge commit | Memicu deploy Production?           | Deployment ID / waktu                                                                       |
| --------- | ---- | ---- | ---------------------------------------------- | ------------ | ----------------------------------- | ------------------------------------------------------------------------------------------- |
| P1        | #165 | 2    | 6 file (label `owner-approved` dipasang Owner) | `6d85cbfa`   | ya — Vercel auto-deploy dari `main` | 2026-12-11 18:54 WIB; bundle baru live 18:57 WIB (chunk `TicketsPage`)                      |
| P1 UX     | #168 | 1    | —                                              | `1a835694`   | ya                                  | — (tanpa migrasi)                                                                           |
| P1 fix G5 | #169 | 2    | `owner-approved`                               | `a722723f`   | ya                                  | — (tanpa migrasi; notifikasi `support`, 400 untuk `bugId` non-UUID)                         |
| P2+P3     | #170 | 2    | `owner-approved`                               | `80ab2c78`   | ya                                  | — (tanpa migrasi; tabel `ticket_bug_links` dan `tasks.system_kind` sudah ada dari `000106`) |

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

| AC-5.1 | Production | Owner: Tiket #3 → "Jadikan bug" → bug `d907e2b1` "[SMOKE TEST] TK-P2 — abaikan" (`user_ticket`, production, open, assignee Developer) di Feature "Perbaikan production" yang dibuat otomatis, tepat satu (2026-12-13 15:47 WIB) | E4 | lulus |
| AC-3.2 | Production | Halaman bug menampilkan "Keluhan user (1 tiket)" tanpa nama pelapor | E4 | lulus |
| AC-5.2 | Production | Tiket #4 → "Gabung ke bug" ke bug yang sama: bug punya 2 tiket, tidak ada bug baru | E4 | lulus |
| AC-6.1 | Production | Balasan ke user tersimpan di riwayat Tiket #3 | E4 | lulus |
| AC-4.1 | Production | Tiket #1 (ditutup) tanpa tombol bug; Tiket #3 dan #4 ditutup dengan alasan "Tiket uji smoke test TK-P2/P3, bukan keluhan nyata." | E4 | lulus |
| AC-4.2, AC-5.3 | Production | Tidak diobservasi di Production (butuh bug terverifikasi dan akun Support); dibuktikan E3 integrasi + verifier | E3 | — |

Data uji: Tiket #1 dan #2 berjudul "[SMOKE TEST] … abaikan", sudah ditutup dengan alasan; Tiket #3 dan #4 juga sudah ditutup. Bug uji `d907e2b1` masih `open` di antrean Developer (lihat §3). Akun
reyand.oneil@assist.id tetap berperan Support di `essential` sampai Owner mengubahnya.

## 3. QA sign-off dan keputusan rilis

| Item               | Isi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA sign-off        | Diterima dengan gap — Claude (agen QA), 2026-12-13, atas delegasi Owner. Dasar: verifier G5 independen P1 dan P2/P3 "Accepted with gaps" ([testing.md](testing.md) §5); gap P1 ditutup di #169; gap P2/P3 (1)–(4) dan (6) ditutup di PR penutupan ini; smoke Production §2                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Keputusan rilis PO | Diterima — Owner (reyand) mendelegasikan penutupan G6 ke Claude lewat chat 2026-12-13 ("aku ingin kamu yang bereskan semua"); berlaku saat Owner me-merge PR penutupan ini                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Gap yang diterima  | (1) **Deviasi AC-4.2**: tiket `resolved` bila semua bug tertaut `verified`, tanpa syarat `release_id` (PHASE-02 §4) — diterima, PRD/ADR-049 diperbarui. (2) Admin belum bisa reset password anggota `support` (PHASE-01 §4) — follow-up. (3) Feature "Perbaikan production" belum diperlakukan sebagai Feature sistem di modul Task: muncul dua kali di pemilih "Jadikan bug" dan bisa diubah/ditutup seperti Feature biasa (verifier P2/P3 gap 5) — follow-up. (4) AC-4.2 dan AC-5.3 tidak diobservasi di Production. (5) Bug uji `d907e2b1` masih `open`: bug tidak bisa dihapus atau ditolak dari status `open` lewat aplikasi; diselesaikan lewat alur bug biasa atau dihapus oleh Owner |
| Rollback plan      | Revert merge #165 di `main` (Vercel deploy ulang otomatis). Tabel baru boleh tetap ada; `down` migrasi menolak bila sudah ada data, jadi data tiket tidak hilang tanpa keputusan. Pelaksana: Owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## 4. Metrik sukses (dari problem.md)

| Metrik                                       | Baseline      | Target                  | Hasil setelah rilis                         | Kapan diukur ulang |
| -------------------------------------------- | ------------- | ----------------------- | ------------------------------------------- | ------------------ |
| Tiket tercatat dengan jam masuk dan severity | 0%            | 100% di Workspace pilot | 100% (kolom wajib di API; 4 tiket uji)      | 2027-01-13         |
| Tiket diperbaiki dengan bug terverifikasi    | 0%            | 100%                    | belum ada tiket nyata `resolved`            | 2027-01-13         |
| Duplikat laporan tergabung                   | tidak terukur | semua duplikat tertaut  | belum ada data nyata (uji: 2 tiket → 1 bug) | 2027-01-13         |

## 5. Checklist penutupan

- [x] Report: [USER_TICKETS_2026-12-13.md](../../reports/USER_TICKETS_2026-12-13.md)
- [x] Stage Tracker di [README.md](README.md) diperbarui
- [x] `docs/features/FEATURE_CATALOG.md` diperbarui
- [x] SSoT/ADR terdampak sudah sesuai implementasi (ADR-049 butir 5, AUTH-017)
- [ ] `TODO.md` → tetap di item program BUG-INTAKE-SLA (TICKET-SLA menunggu U1); bagian USER-TICKETS ditandai selesai
- [x] Follow-up tertaut di §3 (reset password `support`, Feature sistem, bug uji)
