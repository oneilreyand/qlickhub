# QUICK — SUBTASK-REVISION-CONTEXT Catatan revisi QA dan edit/hapus pesan di halaman kerja subtask

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), dua perilaku di satu halaman (banner revisi, diskusi bersama) (1), komponen diskusi diganti ke yang bersama (1); tanpa data, kontrak, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Developer yang membuka subtask yang dikembalikan QA (dari notifikasi atau tautan) tidak melihat alasannya; status tertulis "Dikerjakan". Developer juga tidak bisa mengubah atau menghapus pesannya sendiri di halaman ini.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F1 dan F2, terkonfirmasi live di UXP-0 (2026-12-15): kartu Tugas Saya memuat catatan revisi, halaman `/work/subtasks/:id` tidak. Kode: `myTasks/SubtaskWorkView.tsx` memetakan `changes_requested` ke "Dikerjakan" dan tidak membaca `reviewNotes` (ada di kontrak `Task`); diskusinya daftar sederhana tanpa edit/hapus, padahal API `PATCH`/`DELETE …/comments/:commentId` dan `SubtaskCommentBox` sudah ada.
- Penyebab: halaman kerja subtask (ADR-035) dibuat dengan diskusi versi ringkas dan tanpa state revisi.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx` dan test-nya; `apps/web/src/pages/SubtaskWorkPage.tsx`; `apps/web/src/lib/utils/commentTree.ts` (baru) dan test-nya; `apps/web/src/components/ui/molecules/TaskCommentBox.tsx` dan test-nya (gulir otomatis hanya di daftar pesan); `apps/web/e2e/specs/subtask-revision-context.spec.ts` (baru); kartu ini.
- Isi:
  - Saat status `changes_requested`: kotak "[nama peninjau] meminta perbaikan" di atas halaman berisi `reviewNotes` (atau ajakan bertanya di Diskusi bila kosong); tahap dan Status di samping bernama "Perlu perbaikan".
  - Diskusi memakai `SubtaskCommentBox` bersama (balas, mention, edit, hapus pesan sendiri — AUTH-008), sama seperti panel subtask.
  - `TaskCommentBox` menggulir ke pesan terakhir hanya di dalam daftar pesannya; sebelumnya `scrollIntoView` ikut menggulir seluruh halaman saat kotak berada di halaman penuh (ditemukan saat cek visual phase ini).
- Bukan scope: API, kontrak, otorisasi (backend tetap menegakkan AUTH-008), halaman kerja QA, kartu Tugas Saya (UXP-4b).

Policy: `UI-001`, `UI-002`, `AUTH-008`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                                    | Bukti (E-level) | Perintah / observasi                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------- |
| AC-1: Subtask `changes_requested` menampilkan kotak "[nama peninjau] meminta perbaikan" dengan `reviewNotes`, tahap "Perlu perbaikan", dan tombol Kirim ke QA; tanpa catatan, kotak mengajak bertanya di Diskusi; status lain tanpa kotak. | E2, E4          | `SubtaskWorkView.test.tsx`; `subtask-revision-context.spec.ts`                                     |
| AC-2: Diskusi memakai kotak bersama; hanya pesan milik sendiri yang punya Edit/Hapus; kirim, ubah, dan hapus tersimpan lewat API dan tampil tanpa muat ulang.                                                                         | E2, E4          | `SubtaskWorkView.test.tsx`, `commentTree.test.ts`; `subtask-revision-context.spec.ts` (PostgreSQL) |
| AC-3: Typecheck, lint, docs governance, suite web, dan E2E terkait lulus.                                                                                                                                                             | E2, E4          | `tsc`, `eslint`, `npm run docs:check`, `npx vitest run`, `node e2e/run.mjs`                        |

## Approval Window

- Task / baseline: SUBTASK-REVISION-CONTEXT @ 50521ac4
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-1).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.024 lulus, 0 gagal, 0 skip (termasuk `SubtaskWorkView.test` 15, `commentTree.test` 3, `TaskCommentBox.test` 21 dengan test gulir baru).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error; `npm run docs:check`, `npm run theme:check` — lulus.
- E2E Playwright `subtask-revision-context.spec.ts` (PostgreSQL 16 sekali pakai, desktop + iPhone 13) — exit 0 — 2/2 lulus: kotak revisi berisi nama QA dan catatan, tetap terlihat setelah diskusi dimuat, tahap "Perlu perbaikan"; kirim, ubah, dan hapus pesan dibaca balik dari `task_comments` (hapus = `deleted_at` terisi).
- Cek visual: screenshot desktop 1280 dan HP 390 — kotak revisi di atas tahap, tidak ada gulir otomatis.
- PR dan tier: Tier 1 (tidak menyentuh path Tier 2); berbasis branch `docs/ux-polish-audit-plan`.
- Gap: Tidak ada.
