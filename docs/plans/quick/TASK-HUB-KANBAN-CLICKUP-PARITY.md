# QUICK — TASK-HUB-KANBAN-CLICKUP-PARITY Fix subtask list query & perombakan Kanban ala ClickUp

**Status:** Selesai
**WRA:** 3/16 — satu layer frontend (1), koordinasi `taskService`, `TaskCollection`, `TaskHubKanbanBoard`, dan `TaskHubDashboardTemplate` via shared display module `taskHubDisplay.tsx` (1), validasi unit/theme/docs/SDLC/build (1); tanpa perubahan API, shared contract, data/migrasi, authorization, atau release gate (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  1. Subtask pada **Daftar** Task Hub tidak tampil karena `taskService.listTasks` belum meneruskan parameter `query.includeSubtasks` ke query string HTTP (`/workspaces/:workspaceId/tasks`), walau `TaskHubDashboardTemplate` mengirim `includeSubtasks: true` dan backend `taskQuery.ts` sudah mendukungnya.
  2. E2E `feature-planning.spec.ts` gagal pada selector tombol `Lihat detail <judul>` di desktop `TaskCollection` sejak kolom tombol aksi dihapus pada PR #243.
  3. Tampilan **Kanban** (`TaskHubKanbanBoard.tsx`) masih menumpuk kolom ke dua baris (`lg:grid-cols-3`), memakai banner baca-saja besar, dan kartu Feature/Subtask-nya belum menampilkan chip area, preview subtask inline, progress bar, prioritas, tenggat ringkas, avatar PIC, maupun `ReleaseReadinessSignal` seperti mockup ClickUp.
- Bukti: Inspeksi langsung `apps/web/src/lib/api/taskService.ts`, `apps/api/src/modules/tasks/internal/taskQuery.ts`, `apps/web/e2e/specs/feature-planning.spec.ts`, `apps/web/src/components/ui/organisms/taskHub/TaskHubKanbanBoard.tsx`, log E2E PR #243 (`50218952043`), dan `mockup_task_hub_clickup_kanban_1797561587511.jpg`.
- Penyebab: `includeSubtasks` terlupakan di pemetaan query client `taskService.ts`, dan komponen Kanban belum ditingkatkan ke layout horizontal ClickUp yang kaya konteks.

## Perubahan

- File/path:
  - `apps/web/src/lib/api/taskService.ts`
  - `apps/web/src/lib/api/__tests__/taskService.test.ts`
  - `apps/web/src/components/ui/organisms/taskHub/taskHubDisplay.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/taskHubUtils.ts`
  - `apps/web/src/components/ui/organisms/TaskCollection.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/TaskHubKanbanBoard.tsx`
  - `apps/web/src/components/ui/templates/TaskHubDashboardTemplate.tsx`
  - `apps/web/src/components/ui/organisms/__tests__/TaskCollection.test.tsx`
  - `apps/web/src/components/ui/organisms/taskHub/__tests__/TaskHubViews.test.tsx`
  - `docs/plans/quick/TASK-HUB-KANBAN-CLICKUP-PARITY.md`
- Isi:
  - Meneruskan `query.includeSubtasks` pada `taskService.listTasks` sehingga backend menyertakan array `subtasks` di Daftar dan preview inline Kanban.
  - Mengekstrak helper & badge bersama (`AREA_SHORT`, `AREA_BADGE_CLASSES`, `buildFolderNameMap`, `formatCompactDateRange`, `getTaskPicInfo`, `PicAvatarChip`, `PriorityFlag`, `SubtaskAreaProgress`) ke `taskHubDisplay.tsx` agar Daftar dan Kanban bebas duplikasi.
  - Memulihkan tombol fokus `aria-label="Lihat detail <judul>"` di baris desktop `TaskCollection.tsx` untuk kompatibilitas E2E `feature-planning.spec.ts` tanpa mengganggu kepadatan ClickUp.
  - Merombak `TaskHubKanbanBoard.tsx`: mengganti banner besar dengan 1 baris toolbar board (`Semua Feature | Subtask Feature`, `Group by`, `Tutup Kolom Kosong`), tata letak kolom sejajar horizontal 1 baris dengan garis aksen status di atas + tombol `+ Tambah Feature` (khusus planner, `SINGLE-FEATURE-ENTRY`), serta memperkaya kartu Feature (chip area, preview daftar subtask inline, `ProgressBar`, prioritas flag, tenggat ringkas, avatar PIC, `ReleaseReadinessSignal`, tautan `Lihat Kanban Subtask →`) dan kartu Subtask (`Area` berwarna, prioritas, jadwal, avatar PIC). Mode Kanban tetap baca-saja (`FLOW-001`, `FLOW-002`).
- Bukan scope: Drag-and-drop mutasi status/assignee Kanban, inline edit API, perubahan Jadwal Gantt, API backend, `@qlick/contracts`, migrasi database, atau authorization/RBAC.

Policy: `UI-001`, `UI-002`, `UI-003`, `UI-004`, `UI-005`, `AUTH-002`, `FLOW-001`, `FLOW-002`, `SDLC-001`, `SDLC-002`, `AI-007`, `AI-009`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                                                                                                                                       | Bukti yang dibutuhkan (E-level) | Perintah / observasi                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------ |
| AC-1: `taskService.listTasks` mengirim `includeSubtasks=true` bila diset, dan baris desktop `TaskCollection` memiliki tombol `Lihat detail <judul>`.                                                                                                                                                                                     | E2                              | `taskService.test.ts`, `TaskCollection.test.tsx` |
| AC-2: `TaskHubKanbanBoard` merender toolbar ringkas (`Semua Feature \| Subtask Feature`, `Group by`, `Tutup Kolom Kosong`), kolom horizontal sejajar, quick-add planner (`+ Tambah Feature`), serta kartu Feature dengan chip area, `ProgressBar`, preview subtask inline, prioritas, tenggat, avatar PIC, dan `ReleaseReadinessSignal`. | E2                              | `TaskHubViews.test.tsx`                          |
| AC-3: Mode `Subtask Feature` merender kartu subtask dengan badge area berwarna, prioritas, tanggal, dan avatar PIC sambil mempertahankan pagination 24 item serta penanganan error/retry/403.                                                                                                                                            | E2                              | `TaskHubViews.test.tsx`                          |
| AC-4: Pemeriksaan kualitas lulus: Vitest terdampak, `eslint`, typecheck web, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check -- --base origin/main`, dan build web.                                                                                                                                                        | E2                              | Output perintah + exit code di bagian Hasil      |

## Approval Window

- Task / baseline: `TASK-HUB-KANBAN-CLICKUP-PARITY` @ `56e436c5`
- Path yang diizinkan: seluruh path di bagian Perubahan
- Urutan aksi: buat branch dari `origin/main` → buat Quick Card → edit file & test → jalankan seluruh verifikasi → commit → push branch → buka PR → aktifkan auto-merge (tier 1)
- Masa berlaku dan stop condition: berhenti bila membutuhkan perubahan API, `@qlick/contracts`, migrasi database, authorization, atau path Tier 2.

**Disetujui:** Owner melalui suara & chat, 2026-12-18 — "Langsung eksekusi perbaikan subtask dan perombakan Kanban. Oke eksekusi." atas rencana `TASK-HUB-KANBAN-CLICKUP-PARITY`.

## Hasil

- Vitest `apps/web` (8 file: `taskService.test.ts` 8, `TaskCollection.test.tsx` 9, `TaskHubViews.test.tsx` 10, `TaskHubControlsBar.test.tsx` 6, `TaskHubHeader.test.tsx` 3, `FeatureSpecCreateModal.test.tsx` 4, `WorkHubPage.test.tsx` 6, `taskHubQueryState.test.ts` 10) — exit 0 — 56 lulus, 0 gagal, 0 skip.
- ESLint pada 9 file terdampak — exit 0 — 0 error, 0 warning.
- `npm --prefix apps/web run typecheck` — exit 0.
- `npm run theme:check` — exit 0.
- `npm run docs:check` — exit 0 (12/12 unit test docs + governance lulus).
- `npm run docs:completeness` — exit 0 (68 gap baseline lama, 0 gap baru).
- `npm --prefix apps/web run build` — exit 0 (`built in 3.43s`; warning chunk `index` > 500 kB adalah kondisi lama di luar scope).
- Quality review (`AI-010`): Memisahkan pure helpers ke `taskHubUtils.ts` dan komponen UI ke `taskHubDisplay.tsx` sehingga nol duplikasi logika antara `TaskCollection.tsx` (Daftar) dan `TaskHubKanbanBoard.tsx` (Kanban) serta 0 warning `react-refresh/only-export-components`; `TaskCollection.tsx` kini mengembalikan tombol `Lihat detail <judul>` yang ramah keyboard & E2E `feature-planning.spec.ts`; `taskService.listTasks` meneruskan `includeSubtasks` ke query string HTTP.
- PR dan tier: Tier 1 (`AI-020`, tidak menyentuh path `quality/tier2-paths.txt`).
- Gap: E2E penuh Playwright dan verifikasi screenshot browser live (`E4`) di phone/tablet/desktop diserahkan ke CI PR serta pemeriksaan visual setelah deploy.
