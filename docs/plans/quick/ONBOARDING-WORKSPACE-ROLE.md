# QUICK — ONBOARDING-WORKSPACE-ROLE Panduan onboarding memakai peran di Workspace aktif

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (1), satu modal dan langkahnya (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: di Production (2026-12-16), akun yang berperan Admin di Workspace "essential" melihat panduan onboarding sebagai "Quality Assurance (QA Engineer)".
- Bukti: `organisms/RoleOnboardingModal.tsx` meneruskan `user.role` (peran akun) ke keempat langkah, dan `onboarding/OnboardingWelcomeStep.tsx` memakai `getRoleMeta(user.role)`. Peran yang dipakai API untuk tindakan Workspace adalah peran di Workspace aktif (`selectActiveWorkspaceRole`, E2E-SDLC-FLOW P1).
- Penyebab: modal dibuat sebelum peran per Workspace menjadi sumber peran di web.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/RoleOnboardingModal.tsx`; `onboarding/OnboardingWelcomeStep.tsx` (prop `role` opsional); test `__tests__/RoleOnboardingModal.test.tsx` (fixture Workspace kini mengikuti peran pengguna, dua test baru); E2E `onboarding-workspace-role.spec.ts` (baru); kartu ini.
- Isi: semua langkah onboarding memakai peran di Workspace aktif; peran akun hanya dipakai bila pengguna belum punya peran Workspace.
- Bukan scope: isi panduan per peran, termasuk Support yang masih memakai panduan "Workspace Viewer".

Policy: `UI-001`, `AUTH-002`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                                         | Bukti (E-level) | Perintah / observasi                                                |
| ---------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------- |
| AC-1: pengguna berperan akun QA tetapi Admin di Workspace aktif melihat panduan "Workspace Owner & Admin". | E2, E4          | `RoleOnboardingModal.test.tsx`; `onboarding-workspace-role.spec.ts` |
| AC-2: tanpa peran Workspace, panduan memakai peran akun.                                                   | E2              | `RoleOnboardingModal.test.tsx`                                      |
| AC-3: typecheck, lint, suite web, dan docs governance lulus.                                               | E2              | `tsc`, `eslint`, `vitest`, `docs:check`                             |

## Approval Window

- Task / baseline: ONBOARDING-WORKSPACE-ROLE @ b75bd424
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-16 — "boleh" (perbaiki temuan onboarding).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.042 lulus, 0 gagal, 0 skip (180 file). Tanpa perbaikan, test baru AC-1 gagal.
- `tsc --noEmit` web — exit 0; `eslint` — 0 error (1 peringatan `react-refresh` di `OnboardingWelcomeStep.tsx` sudah ada di `main`).
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `onboarding-workspace-role.spec.ts` — exit 0 — 2/2 lulus.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
