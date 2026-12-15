# QUICK — SINGLE-FEATURE-ENTRY Satu jalan membuat Feature lewat tahap Plan

**Status:** Selesai
**WRA:** 3/16 — satu lapisan frontend (1), dua layar pembuatan berubah (Task Hub dan Tugas Saya) (1), komponen lama dihapus beserta test-nya (1); tanpa data, kontrak, migrasi, atau otorisasi baru (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Owner/Admin/PO punya beberapa cara membuat Feature yang saling bertentangan.
- Bukti: audit kode `origin/main` @ 80ab2c78 (chat Owner, 2026-12-14):
  - `TaskHubHeader.tsx`: tombol "Buat Feature manual" dan "Tulis ide".
  - "Buat Feature manual" membuka `CreateTaskModal.tsx` berjudul "Buat Task Baru" dengan field "Judul Task" dan "Deskripsi (Opsional)"; di dalamnya banner "✨ Buka AI" membuka `AiTaskGeneratorModal.tsx` yang membuat Feature lengkap tanpa tahap Plan.
  - `MyTasksDashboard.tsx`: tombol "Buat Task" membuka `CreateTaskModal` yang sama.
  - Keputusan Owner: alur Feature adalah Plan → PRD → Task → Apply dengan semua field wajib; asisten AI berada di tahap Plan.
- Penyebab: jalur lama (manual dan AI Task Generator) tidak dicabut saat alur Plan dibuat (SIMPLE-UI-DELIVERY-FLOW).

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/taskHub/TaskHubHeader.tsx` dan test-nya; `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`; `apps/web/src/components/ui/organisms/MyTasksDashboard.tsx` dan test-nya; `apps/web/src/pages/MyTasksPage.tsx`; `apps/web/src/components/ui/organisms/FeatureSpecCreateModal.tsx`; `apps/web/src/features/tasks/index.ts`; hapus `apps/web/src/components/ui/organisms/CreateTaskModal.tsx`, `AiTaskGeneratorModal.tsx`, test keduanya, dan `apps/web/src/lib/api/aiTaskGeneratorService.ts`; teks "Tulis ide" di `FeatureStageStepper.tsx`, `taskDetail/FeatureStagePanels.tsx` dan test-nya; `apps/web/e2e/specs/e2e-sdlc-flow.spec.ts`; `docs/features/AI_TASK_GENERATOR_MODAL.md`, `docs/features/FEATURE_CATALOG.md`, `docs/features/ROLE_FLOWS.md`; kartu ini.
- Isi:
  - Task Hub dan Tugas Saya punya satu tombol "Buat Feature" (Owner, Admin, PO) yang membuka modal judul + ide lalu tahap Plan.
  - Modal manual dan AI Task Generator beserta klien web-nya dihapus.
  - Teks Apply untuk Feature lama tanpa Plan menyebut "dimulai dari Plan".
- Bukan scope: endpoint backend `/workspaces/:workspaceId/ai/*`, kontrak `@qlick/contracts` `aiTaskGenerator`, dan `apps/api/src/app.ts` — penghapusannya mengubah shared contract dan path Tier 2, jadi menunggu jalur Standar. Feature lama yang dibuat tanpa Plan tetap bisa dibuka dan dikerjakan seperti sebelumnya. Asisten AI di tahap Plan tidak berubah.

Policy: `UI-001`, `UI-002`, `AI-001`, `FLOW-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                                                | Bukti (E-level) | Perintah / observasi                                                     |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| AC-1: Task Hub menampilkan satu tombol "Buat Feature" untuk Owner/Admin/PO, tanpa tombol manual atau AI; Dev/QA tidak melihatnya. | E2              | `TaskHubHeader.test.tsx`                                                 |
| AC-2: Tugas Saya menampilkan "Buat Feature" yang membuka modal yang sama dan lanjut ke `/work/features/:id?tahap=plan`.           | E2              | `MyTasksDashboard.test.tsx`; `e2e-sdlc-flow.spec.ts` memakai tombol baru |
| AC-3: Tidak ada lagi import atau file `CreateTaskModal`, `AiTaskGeneratorModal`, `aiTaskGeneratorService` di web.                 | E2              | `grep` + `tsc --noEmit`                                                  |
| AC-4: Typecheck, lint, docs governance, dan suite web lulus.                                                                      | E2, E4          | `npm run docs:check`, `tsc`, `eslint`, `npx vitest run` di `apps/web`    |

## Approval Window

- Task / baseline: SINGLE-FEATURE-ENTRY @ 6ec2db01
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge ke `main` sampai Owner memutuskan
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, otorisasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-14 — "ok kerjakan semua" atas usulan satu jalur Buat Feature dan penghapusan AI Task Generator lama.

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` (8 shard) — exit 0 — 984 test lulus, 0 gagal, 0 skip (termasuk `TaskHubHeader.test` 2, `MyTasksDashboard.test` 10, `FeatureStageStepper.test`, `FeatureStagePanels.test`). Jumlah turun dari baseline karena `CreateTaskModal.test` dan `AiTaskGeneratorModal.test` ikut dihapus bersama komponennya.
- `npx tsc --noEmit -p apps/web/tsconfig.json` — exit 0; `grep` `CreateTaskModal|AiTaskGeneratorModal|aiTaskGeneratorService` di `apps/web/src` — 0 hasil.
- `npx eslint` pada folder yang diubah — 0 error (warning lama di file lain).
- `npm run docs:check`, `npm run docs:completeness` (0 gap baru) — lulus. `npx vite build` — exit 0.
- PR dan tier: Tier 1; tanpa merge sampai Owner memutuskan.
- E2E Playwright (Chrome, PostgreSQL 16 sekali pakai, desktop + iPhone 13) pada `feat/remove-legacy-ai-generator` (berisi commit ini) — exit 0 — 79 lulus, 1 dilewati sesuai desain (`e2e-sdlc-flow` hanya desktop): `e2e-sdlc-flow` memakai tombol "Buat Feature" → Plan → PRD → Task → Keputusan Rilis. `subtask-assignee-sync` desktop sekali gagal saat halaman pertama belum termuat, lalu lulus 2/2 saat diulang tanpa perubahan kode.
- Cek visual: screenshot desktop 1280 dan HP 390 — Task Hub hanya punya satu tombol "Buat Feature", modal "Buat Feature" tampil benar; spec sementara memastikan tidak ada tombol "manual", "Tulis ide", atau "Buka AI".
- Gap: Tidak ada.
