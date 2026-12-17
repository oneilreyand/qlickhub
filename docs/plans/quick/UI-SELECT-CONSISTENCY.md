# QUICK — UI-SELECT-CONSISTENCY Migrasi `<select>` native ke atom `Select`

**Status:** Selesai
**WRA:** 2/16 — UI refactor lintas 8 file organism tanpa perubahan API, schema, atau otorisasi.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: 19 elemen `<select>` di 8 file organism masih memakai tag HTML `<select>` langsung alih-alih atom generik `apps/web/src/components/ui/atoms/Select.tsx`.
- Bukti: `grep -rn "<select" apps/web/src --include="*.tsx" -l` menampilkan 8 file organism selain `Select.tsx`.
- Penyebab: Implementasi form select sebelumnya ditulis langsung di masing-masing organism sebelum konsolidasi ke atom `Select`.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/InviteMemberModal.tsx`
  - `apps/web/src/components/ui/organisms/WorkspaceMembersTable.tsx`
  - `apps/web/src/components/ui/organisms/QaTraceabilityMatrix.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/TestCaseImportWizardModal.tsx`
  - `apps/web/src/components/ui/organisms/taskDetail/FeatureReferencesPanel.tsx`
  - `apps/web/src/components/ui/organisms/taskDetail/FeaturePropertiesBar.tsx`
  - `apps/web/src/components/ui/organisms/taskDetail/TaskDetailOverviewTab.tsx`
  - `apps/web/src/components/ui/organisms/taskDetail/FeatureSpecPlanPanel.tsx`
- Bukan scope: Dropdown/popover custom dengan konten khusus (`NotificationDropdown`, `WorkspaceSwitcher`, `Header` profile menu, `FeaturePropertiesBar` schedule popover).

## Acceptance Criteria → bukti

| AC                                                         | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                           |
| ---------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------- |
| AC-1 Tidak ada lagi `<select>` native di luar `Select.tsx` | E2                              | `grep -rn "<select" apps/web/src --include="*.tsx" -l` hanya mengembalikan `Select.tsx`        |
| AC-2 Typecheck dan unit test komponen terkait lolos        | E2                              | `npm --workspace apps/web run typecheck` (exit 0) dan `vitest run` 5 file (30/30 tests passed) |

## Approval Window

- Task / baseline: UI-SELECT-CONSISTENCY @ `main`
- Path yang diizinkan: 8 file organism di `apps/web/src/components/ui/organisms/**` dan `docs/plans/quick/UI-SELECT-CONSISTENCY.md`
- Urutan aksi: edit → test → commit → PR → auto-merge (tier 1)
- Masa berlaku dan stop condition: Selesai untuk PR migrasi atom `Select`; berhenti jika CI atau test gagal.

**Disetujui:** Owner (user), 2026-12-17, persetujuan langsung di chat ("ok jalankan" & PR approval)

## Hasil

- Perintah — exit code — pass/fail/skip:
  - `npm --workspace apps/web run typecheck` — exit 0 — pass
  - `npm --workspace apps/web exec -- vitest run src/components/ui/atoms/__tests__/Select.test.tsx src/components/ui/organisms/__tests__/InviteMemberModal.test.tsx src/components/ui/organisms/myTasks/__tests__/TestCaseImportWizardModal.test.tsx src/components/ui/organisms/taskDetail/__tests__/TaskDetailOverviewTab.test.tsx src/components/ui/organisms/taskDetail/__tests__/FeatureReferencesAndMedia.test.tsx` — exit 0 — 5 files, 30 passed, 0 failed, 0 skipped
- PR dan tier: Tier 1 (tidak menyentuh path di `quality/tier2-paths.txt`)
- Gap: Tidak ada
