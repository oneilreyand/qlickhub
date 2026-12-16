# OWNER-ONLY-ADMIN-ROLE — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-15 ("ok jalankan dengan rekomendasimu", D1 = b) dan 2026-12-16 (jawaban: memberi dan menghapus Admin juga khusus Owner); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, AUTH-018

WRA 6/16: dua lapisan (2), authorization (2), beberapa jalur API (1), UI ikut (1). Jalur Standar.

## 1. Peta phase

| Phase | Isi                                | AC                                             |
| ----- | ---------------------------------- | ---------------------------------------------- |
| P1    | Guard server + UI + dokumen policy | AC-1.1, AC-2.1, AC-2.2, AC-3.1, AC-4.1, AC-5.1 |

## 2. Task per phase

### Phase 1 — Owner-only Admin

| Task    | Layer | Isi                                                                                                                                       |
| ------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| P1-BE-1 | BE    | `internal/adminRoleGuard.ts` baru; guard di `updateMemberRole` dan `applyMemberAssignments` (`workspaceMembership.ts`)                    |
| P1-BE-2 | BE    | Baris Admin tidak valid di pratinjau `memberImport.ts`                                                                                    |
| P1-BE-3 | BE    | Test integrasi `ownerOnlyAdminRoleApiIntegration.test.ts`                                                                                 |
| P1-FE-1 | FE    | `MemberAccessCellModal` (`canManageAdmin`), `InviteMemberModal` (`ownedWorkspaceIds`), `MemberAccessPage`, `WorkspaceMembersTable` + test |
| P1-DOC  | Docs  | ADR-053, AUTH-018, Feature folder ini                                                                                                     |
| P1-QA-1 | QA    | Suite API workspace di PostgreSQL, suite web, E2E Anggota & Akses                                                                         |

## 3. Stop condition

Berhenti bila perlu migrasi atau mengubah kontrak `packages/contracts`.
