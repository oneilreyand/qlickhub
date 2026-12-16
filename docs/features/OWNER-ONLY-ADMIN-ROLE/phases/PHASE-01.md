# OWNER-ONLY-ADMIN-ROLE — Tahap 4: Build Phase 01 — Owner-only Admin

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-2.1, AC-2.2, AC-3.1, AC-4.1, AC-5.1
**Applicable Policy IDs:** AUTH-018

## 1. Approval Window

| Item                             | Isi                                                                                                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | OWNER-ONLY-ADMIN-ROLE P1                                                                                                                                   |
| Branch / baseline commit         | `feat/uxp9-owner-only-admin-role` di atas `f8ff8e82`                                                                                                       |
| File/path yang diizinkan         | Lihat [breakdown](../breakdown.md) §2, dokumen Feature ini, ADR-053, `docs/adr/README.md`, `docs/POLICY_REGISTRY.md`, `docs/plans/UX_POLISH_AUDIT_PLAN.md` |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2: tunggu label `owner-approved`); tanpa merge oleh agent                                                    |
| Pemeriksaan yang akan dijalankan | typecheck, suite API workspace di PostgreSQL, suite web, E2E, eslint, docs:check, sdlc:check                                                               |
| Risiko & recovery                | Admin tidak bisa lagi mengangkat Admin; recovery: revert commit                                                                                            |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                           |
| Disetujui                        | Owner melalui chat, 2026-12-15 ("ok jalankan dengan rekomendasimu", D1 = b) dan 2026-12-16 (jawaban: memberi dan menghapus Admin juga khusus Owner)        |

## 2. Log perubahan

| Task    | File berubah                                                                                                          | Ringkasan                            |
| ------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| P1-BE-1 | `internal/adminRoleGuard.ts` (baru), `internal/workspaceMembership.ts`                                                | Guard ubah peran dan penugasan       |
| P1-BE-2 | `internal/memberImport.ts`                                                                                            | Baris Admin tidak valid di pratinjau |
| P1-BE-3 | `__tests__/ownerOnlyAdminRoleApiIntegration.test.ts` (baru)                                                           | 4 test HTTP/PostgreSQL               |
| P1-FE-1 | `MemberAccessCellModal.tsx`, `InviteMemberModal.tsx`, `WorkspaceMembersTable.tsx`, `MemberAccessPage.tsx`, test modal | Opsi Admin disaring, Admin baca saja |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Tidak ada.
