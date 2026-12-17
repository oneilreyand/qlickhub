# QUICK — FEATURE-STEPPER-ACTIVE-CONDITION Perbaikan kondisi active, done, dan disabled stepper Plan · PRD · Task · Apply

**Status:** Disetujui
**WRA:** 3/16 — satu lapisan frontend (1), satu alur halaman detail Feature (1), mengubah perilaku tampilan & navigasi tahap yang diuji (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: tab `Plan`, `PRD`, `Task`, dan `Apply` pada halaman detail Feature menampilkan kondisi active (`aria-current`), centang selesai (`isDone`), dan status terkunci (`disabled`) yang tidak konsisten.
- Bukti: audit langsung pada `FeatureStageStepper.tsx`, `TaskDetailDrawer.tsx`, `featureStages.ts`, dan `FeatureDetailPage.tsx`:
  1. `Apply` tetap enabled saat `spec.status === 'task'` (walau draf Task belum lengkap) dan saat `applied`, padahal klik `Apply` lari ke `task-summary` dan tooltip `'Sudah diterapkan'` tidak pernah tercapai.
  2. `activeTab` default ke `'overview'` (`Task`) dan `hasPickedInitialStage` tidak di-reset saat berpindah Feature, sehingga tab `Task` sempat/terjebak aktif meski Feature berada di `Plan` atau `PRD`.
  3. URL `?tahap=task` pada Feature tahap `plan` dapat membuat tab yang `disabled` tetap bertanda `aria-current="step"`.
  4. Feature legacy (dan Spec yang masih loading) menandai tahap aktif saat ini sebagai selesai (`isDone`) sebelum `done`.
  5. Tahap `currentStage` yang sedang dikerjakan tampak identik dengan tahap terkunci (`border-dashed`) saat user melihat tahap sebelumnya.
  6. `pendingStages` tidak menahan centang `Apply` saat Brief masih Draft, serta tidak memeriksa `spec.completeness` saat draf `Plan`/`PRD` diedit kembali menjadi belum lengkap.
  7. Query `?tahap=` tetap tertinggal di URL saat membuka tab header (`Aktivitas`, `Bug`, `Jejak Delivery`).
- Penyebab: logika tahap tersebar di `TaskDetailDrawer` tanpa satu helper penentu status stepper dan tanpa sinkronisasi saat ganti Feature atau membuka tab terkunci.

## Perubahan

- File/path:
  - `apps/web/src/lib/utils/featureStages.ts` (`resolveFeatureStepperState`)
  - `apps/web/src/components/ui/molecules/FeatureStageStepper.tsx`
  - `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx`
  - `apps/web/src/pages/FeatureDetailPage.tsx`
  - `apps/web/src/lib/utils/__tests__/featureStages.test.ts`
  - `apps/web/src/components/ui/molecules/__tests__/FeatureStageStepper.test.tsx`
  - `apps/web/src/components/ui/organisms/__tests__/TaskDetailDrawer.test.tsx`
  - `apps/web/src/pages/__tests__/FeatureDetailPage.test.tsx`
  - kartu ini (`docs/plans/quick/FEATURE-STEPPER-ACTIVE-CONDITION.md`)
- Isi:
  - Menyatukan derivasi `currentStage`, `currentStageInProgress`, `disabledStages`, `pendingStages`, `applied`, dan `hasSpec` di `resolveFeatureStepperState`.
  - Mencegah tahap `disabled` mendapat `aria-current="step"`, membedakan visual tahap aktif berjalan (`isActiveInProgress`), dan melengkapi tooltip `Apply` saat tahap `Task` belum lengkap.
  - Menginisialisasi `activeTab` dari `task.featureStage`, mereset `hasPickedInitialStage` saat pindah Feature (`key={task.id}` + reset state), mengarahkan balik jika tab aktif masuk `disabledStages`, dan menghapus `?tahap=` saat membuka tab header non-stage.
- Bukan scope: perubahan kontrak API, backend `taskPlanningStage`, atau penambahan layar khusus untuk `Apply`.

Policy: `UI-001`, `UI-002`, `QA-001`, `SDLC-002`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                          | Bukti (E-level) | Perintah / observasi                                                           |
| ----------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------ |
| AC-1: `Apply` terkunci saat Task belum `applyReady` dan saat `applied`; Brief Draft menahan PRD & Apply.    | E2              | `featureStages.test.ts`; `FeatureStageStepper.test.tsx`                        |
| AC-2: Tab terkunci tidak pernah `aria-current` dan `?tahap=` terkunci otomatis kembali ke tahap aktif Spec. | E2              | `FeatureStageStepper.test.tsx`; `TaskDetailDrawer.test.tsx`                    |
| AC-3: Pindah antar-Feature mereset tahap aktif; tab header menghapus `?tahap=` dari URL.                    | E2              | `TaskDetailDrawer.test.tsx`; `FeatureDetailPage.test.tsx`                      |
| AC-4: Suite unit/komponen terkait, build `@qlick/web`, dan `docs:check` lulus.                              | E2              | `vitest run` (4 file, 78/78 lulus), `npm --workspace @qlick/web run build`, `docs:check` |

## Approval Window

- Task / baseline: FEATURE-STEPPER-ACTIVE-CONDITION @ b317df21
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → build → docs:check → commit → push branch → PR Tier 1 + auto-merge (`AI-020`)
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-17 — "ok kerjakan perbaikan" dan "commit push ke main dan naikan ke prod" (dijalankan melalui PR Tier 1 auto-merge ke `main` sesuai `AI-020`).

## Hasil

- `npm --workspace @qlick/web run test -- --run src/lib/utils/__tests__/featureStages.test.ts src/components/ui/molecules/__tests__/FeatureStageStepper.test.tsx src/components/ui/organisms/__tests__/TaskDetailDrawer.test.tsx src/pages/__tests__/FeatureDetailPage.test.tsx` — exit 0 — 78 lulus, 0 gagal, 0 skip (4 file).
- `npm --workspace @qlick/web run build` — exit 0 (`built in 4.32s`).
- `npm run docs:check` — exit 0.
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`).
