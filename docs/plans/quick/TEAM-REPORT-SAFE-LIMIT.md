# QUICK — TEAM-REPORT-SAFE-LIMIT Laporan tim memakai batas aman yang sama dengan Beban kerja

**Status:** Selesai
**WRA:** 1/16 — satu fungsi kalimat di web (1); API, kontrak, data, dan otorisasi tidak berubah (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: "Kapasitas minggu depan" di Laporan tim memakai batas 90% untuk semua area, sedangkan Beban kerja memakai 80% untuk Developer dan 60% untuk QA (ADR-056). QA di 75% tertulis "di bawah 90%" di laporan, tetapi "Penuh" di Beban kerja.
- Bukti: Production, 2026-12-23 17:11 WIB, akun Owner: "Semua area di bawah 90%: Backend 20%, QA 27%."; `teamReportText.ts` @ `50b7eb1c` (`HIGH_LOAD_PERCENT = 90`).
- Penyebab: ROLE-WORKLOAD P2 mengganti batas di Beban kerja dan Ikhtisar, tetapi kalimat laporan tertinggal.

## Perubahan

- File/path: `apps/web/src/features/leader/teamReportText.ts` dan test-nya; bukti rilis di `docs/features/ROLE-WORKLOAD/` dan `docs/features/ROLE-REPORTS/`; `TODO.md`; kartu ini.
- Isi: batas diambil dari `LEADER_LOAD_SAFE_LIMIT`, dan kalimatnya menyebut batas tiap area.
- Bukan scope: angka beban, label per orang, dan batas itu sendiri.

Policy: `FLOW-011`, `SDLC-002`.

## Acceptance Criteria → bukti

| AC                                                                                                             | Bukti (E-level) | Perintah / observasi                                             |
| -------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------- |
| AC-1: area di atas batas perannya disebut bersama batasnya; tepat di batas masih aman, sama dengan Beban kerja | E2              | `teamReportText.test.ts`: 75% aman untuk Backend, tidak untuk QA |
| AC-2: tidak ada lagi angka batas yang ditulis terpisah di laporan                                              | E1              | `HIGH_LOAD_PERCENT` dihapus                                      |

## Approval Window

- Task / baseline: TEAM-REPORT-SAFE-LIMIT @ `50b7eb1c`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1); tanpa merge dan tanpa auto-merge oleh agent
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah API atau kontrak.

**Disetujui:** Owner melalui chat, 2026-12-23 17:26 WIB — "ok jalankan" atas usulan PR Test Case, PR Login, dan PR Laporan tim.

## Hasil

- `npm --prefix apps/web run test` — 1.179 lulus (200 file), 0 gagal.
- `npm run validate` — exit 0.
- PR dan tier: Tier 1.
- Gap: E2E penuh dijalankan CI. Kalimatnya belum dilihat di Production.
