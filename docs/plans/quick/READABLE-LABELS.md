# QUICK — READABLE-LABELS Label Indonesia, kata kerja tombol, dan pesan akses yang benar

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), beberapa layar (Tugas Saya, riwayat serah-terima, daftar Bug, Tim & Akses, halaman 403) (1), mengubah teks yang dipakai test lama (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: kartu Tugas Saya seragam "Buka pekerjaan"; status/prioritas jatuh ke nilai mentah bila istilah tidak dikenal; catatan revisi tercetak dua kali; kode inline dalam catatan tampil dengan backtick; daftar Bug menampilkan `ID: 1a2b3c4d` dan tingkat `critical`; Tim & Akses menampilkan spesialisasi mentah; halaman 403 Subtask berkata "berada di Workspace yang tidak dapat Anda akses" kepada anggota Workspace yang sama.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F5 (web), F6, F20, F21. `RoleAwareWorkQueuePanel.tsx` `workStateCopy.actionable.action = 'Buka pekerjaan'`, `localizeTerm` fallback `value.replace(/_/g, ' ')`, alasan dan `lastMessage.body` dirender berdampingan; `BugExperiencePanel.tsx` `ID: {bug.id.slice(0, 8)}` dan `{bug.severity}`; `WorkspaceMembersTable.tsx` `{specialty}`; `SubtaskWorkPage.tsx`, `TestCaseNewPage.tsx`, `TestCaseRunPage.tsx`, `BugWorkPage.tsx` teks 403.
- Penyebab: label ditulis per layar tanpa satu peta istilah; 403 dari peran/penugasan diberi teks untuk Workspace lain.

## Perubahan

- File/path: `apps/web/src/lib/utils/workLabels.ts` (baru, satu peta label status Subtask, prioritas, area, tingkat dan status Bug; nilai tak dikenal dimanusiakan); `lib/utils/queueReason.ts` (baru); `lib/utils/accessCopy.ts` (baru); `components/ui/atoms/InlineCodeText.tsx` (baru); `organisms/myTasks/RoleAwareWorkQueuePanel.tsx`; `organisms/HandoffTimeline.tsx`; `organisms/BugExperiencePanel.tsx`; `organisms/WorkspaceMembersTable.tsx`; empat halaman 403 di atas; test unit baru `workLabels.test.ts`, `InlineCodeText.test.tsx`, `RoleAwareWorkQueuePanelCopy.test.tsx`; penyesuaian `MyTasksDashboard.test.tsx`, `RoleAwareWorkQueuePanelClaim.test.tsx`, `WorkspaceMembersTable.test.tsx`, `SubtaskWorkPage.test.tsx`, fixture `test/workQueueFixture.ts` (kini memakai teks alasan server UXP-4a); E2E `readable-labels.spec.ts` (baru) dan `qa-page-work.spec.ts` (selektor tombol); kartu ini.
- Isi:
  - Tombol utama kartu yang siap ditindak memakai kata kerja `nextAction` ("Lanjutkan Subtask", "Tindak Lanjuti Masukan Review", "Mulai Perbaikan Bug"); kartu berprasyarat dan informasi tetap "Lihat prasyarat"/"Lihat konteks".
  - `localizeReason` dihapus: alasan dari server (UXP-4a) sudah Indonesia. Bila catatan revisi sama dengan pesan, alasan menjadi "Perbaikan diminta; lihat catatan di bawah."
  - Kode inline dalam pesan Tugas Saya dan riwayat serah-terima tampil sebagai chip `code`; tidak ada HTML yang diparse.
  - Daftar Bug tanpa ID pendek (judul sudah tampil), tingkat memakai label; spesialisasi Tim & Akses memakai label.
  - 403: "Peran atau penugasan Anda belum mengizinkan membuka … ini. Minta PO atau Admin Workspace bila Anda perlu akses."
- Bukan scope: halaman Task/Feature 403 (teksnya sudah menyebut peran); affordance read-only (UXP-5).

Policy: `UI-001`, `UI-002`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                          | Bukti (E-level) | Perintah / observasi                                                   |
| ----------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------- |
| AC-1: tombol utama kartu siap ditindak memakai kata kerja tindakan berikutnya, bukan "Buka pekerjaan" (F6). | E2, E4          | `RoleAwareWorkQueuePanelCopy.test.tsx`; `readable-labels.spec.ts`      |
| AC-2: Tugas Saya tidak memuat nilai enum mentah atau teks Inggris; label lewat satu peta (F5).              | E2, E4          | `workLabels.test.ts`; `readable-labels.spec.ts` (PostgreSQL)           |
| AC-3: catatan revisi tercetak sekali dan kode inline tampil sebagai chip (F21).                             | E2, E4          | `RoleAwareWorkQueuePanelCopy.test.tsx`; `InlineCodeText.test.tsx`; E2E |
| AC-4: 403 halaman kerja menyebut peran/penugasan, bukan Workspace lain (F20).                               | E2              | `SubtaskWorkPage.test.tsx`                                             |
| AC-5: typecheck, lint, suite web, E2E Tugas Saya QA lama, dan docs governance lulus.                        | E2, E4          | `tsc`, `eslint`, `vitest`, `qa-page-work.spec.ts`, `docs:check`        |

## Approval Window

- Task / baseline: READABLE-LABELS @ c07a3a28 (di atas WORK-QUEUE-COPY)
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-4b).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.022 lulus, 0 gagal, 0 skip (179 file).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error, 0 warning.
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `readable-labels.spec.ts` dan `qa-page-work.spec.ts` — exit 0 — 14/14 lulus. Kartu revisi berlabel "Tindak Lanjuti Masukan Review", catatan sekali dengan chip `POST /checkout`, tidak ada "Buka pekerjaan", "in progress", "changes_requested", atau "berstatus".
- Cek visual: screenshot Tugas Saya Developer desktop 1280 dan HP 390.
- PR dan tier: Tier 1; berbasis branch `feat/uxp4a-work-queue-copy` (merge UXP-4a lebih dulu, karena `localizeReason` dihapus).
- Gap: Tidak ada.
