# QUICK — DEV-FLOW-QA-HANDOFF-NOTIFICATION Notifikasi ke QA saat Developer mengirim subtask

**Status:** Selesai
**WRA:** 3/16 (rubrik `docs/4_AGENT_DEV_GUIDELINES.md` §2A.B) — Kejelasan requirement 0 (penerima = QA yang ditugaskan di subtask QA Feature yang sama), Lapisan terdampak 1 (backend saja), Data/migrasi 0 (memakai tabel `notifications` dan tipe `status_change` yang ada), Authorization 0 (aturan status tidak berubah), Shared contract 0, Ketersinggungan 1 (`notifyTaskUpdated` dipanggil semua perubahan task), Validasi 1 (integration test PostgreSQL + E2E), Ketergantungan eksternal 0. Status: Ready.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

Audit dan rencana: Project qlickHub `plans/DEV_FLOW_AUDIT_PLAN.md` (DF-3). Pasangan frontend: `docs/plans/quick/DEV-FLOW-HANDOFF-UI.md` (PR terpisah).

## Problem

- Gejala: saat Developer menekan "Kirim ke QA", QA yang akan menguji tidak menerima notifikasi. QA baru tahu dari antrean Tugas Saya bila kebetulan membukanya.
- Bukti: `apps/api/src/modules/tasks/internal/taskLifecycle.ts` `notifyTaskUpdated` — perubahan status hanya memberi tahu assignee dan reporter subtask; subtask Developer tidak punya hubungan langsung ke QA. Integration test baru gagal di `origin/main` @ `95b5d80c` (0 notifikasi untuk QA).
- Penyebab: penerima notifikasi status tidak memperhitungkan subtask QA di Feature yang sama.

## Perubahan

- File/path:
  - `apps/api/src/modules/tasks/internal/taskLifecycle.ts`
  - `apps/api/src/modules/notifications/__tests__/notificationApiIntegration.test.ts`
  - `apps/web/e2e/specs/e2e-sdlc-flow.spec.ts`
  - `docs/plans/quick/DEV-FLOW-QA-HANDOFF-NOTIFICATION.md`
- Isi:
  - Pemicu 3 di `notifyTaskUpdated`: subtask non-QA yang berpindah ke `in_review` mengirim notifikasi in-app + push "Siap diuji QA" — `{Developer} mengirim "{subtask}" ke QA untuk diuji.` — ke assignee setiap subtask QA Feature yang sama yang tidak dibatalkan. Notifikasi menautkan subtask Developer.
  - Pengirim tidak memberi tahu dirinya sendiri; penerima ganda digabung; subtask QA tanpa assignee atau dibatalkan dilewati.
  - Kegagalan notifikasi dicatat (`console.warn`) dan tidak membatalkan perubahan status yang sudah tersimpan.
  - Hasil `updateTaskInTransaction` kini membawa `parentTaskId` dan `deliveryArea` (internal modul, bukan kontrak).
- Bukan scope: isi catatan serah-terima di notifikasi (catatan tetap di komentar `ready_for_qa`), notifikasi untuk `in_review` subtask QA, perubahan aturan status, kontrak, migrasi, UI.

Policy: `FLOW-001`, `SDLC-002`, `TEST-001`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                    | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                          |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| AC-1: Developer mengirim subtask ke QA → QA yang ditugaskan di Feature menerima satu notifikasi "Siap diuji QA".      | E3                              | `notificationApiIntegration.test.ts` ("notifies the Feature QA assignee… (DF-3)"), PostgreSQL |
| AC-2: Tidak ada notifikasi sebelum dikirim, untuk assignee subtask QA yang dibatalkan, atau untuk Developer pengirim. | E3                              | test yang sama                                                                                |
| AC-3: QA melihat notifikasi itu di lonceng dalam alur nyata Dev → QA.                                                 | E3 (CI)                         | `e2e-sdlc-flow.spec.ts` langkah 3                                                             |
| AC-4: Tidak ada regresi API.                                                                                          | E2/E3                           | seluruh suite `apps/api` (`node --test`), `typecheck`, `eslint`, `docs:check`, `sdlc:check`   |

## Approval Window

- Task / baseline: `DEV-FLOW-QA-HANDOFF-NOTIFICATION` @ `95b5d80c`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1). PR menunggu Owner untuk merge.
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan kontrak, migrasi, aturan status, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok kerjakan perubahan ini" atas audit alur Developer (DF-3: notifikasi QA beserta E2E).

## Hasil

- Test DF-3 (`notificationApiIntegration.test.ts`, PostgreSQL 16 lokal + semua migrasi): lulus di perubahan ini; **gagal** di `origin/main` @ `95b5d80c` (perubahan `taskLifecycle.ts` dikembalikan sementara), jadi test menangkap masalahnya.
- Seluruh suite `apps/api` (`NODE_ENV=test node --test`, 158 file): exit 0 — 900 tests, 900 pass, 0 fail, 0 skipped.
- E2E `npm --prefix apps/web run test:e2e -- e2e-sdlc-flow` (Chromium, DB sekali pakai): exit 0 — desktop-chromium lulus (1,3 menit); mobile-chromium di-skip oleh spec. Dengan backend lama: exit 1, gagal di langkah 3 menunggu teks `Flow Dev BE mengirim "Backend pendaftaran pasien" ke QA untuk diuji.` di lonceng QA.
- `npm --prefix apps/api run typecheck`, `eslint` + `prettier --check` pada file yang berubah, `npm run docs:check`, `npm run docs:completeness`, `npm run sdlc:check -- --base origin/main` — exit 0.
- Quality review (§2A.H): memakai `notificationService.createBulkNotifications` (in-app + push) dan tipe `status_change` yang ada, tanpa tabel, kontrak, atau tipe baru; satu query `TaskModel.findAll` per pengiriman; kegagalan notifikasi tidak membatalkan status.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`); merge menunggu Owner. Independen dari PR `DEV-FLOW-HANDOFF-UI`; urutan merge bebas.
- Gap: isi catatan serah-terima belum disertakan di notifikasi (tetap di komentar `ready_for_qa` pada subtask).
