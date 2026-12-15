# OWNER-ONLY-ADMIN-ROLE — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, SDLC-001

Database: PostgreSQL 17 sekali pakai (embedded di VM kerja), `qa_management_test` dari migrasi kanonis.

| AC                         | Perintah                                                                                      | Exit | Hasil                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------- |
| AC-1.1, 2.1, 2.2, 3.1, 5.1 | `node --test dist/modules/workspaces/__tests__/ownerOnlyAdminRoleApiIntegration.test.js`      | 0    | 4/4 lulus; tanpa guard (stash) suite yang sama gagal 4/4 |
| Regresi                    | `node --test` 17 file `dist/modules/workspaces/__tests__/*` dan `ticketBugLinkApiIntegration` | 0    | semua lulus                                              |
| AC-4.1                     | `vitest` `MemberAccessCellModal.test.tsx`, `InviteMemberModal.test.tsx`                       | 0    | lulus                                                    |
| Semua                      | `tsc` api + web, `eslint`, `docs:check`, `checkSdlc`                                          | 0    | lulus                                                    |

Suite web penuh: `npx vitest run --shard=N/8` — exit 0 — 1.038 lulus, 0 gagal, 0 skip (180 file).

E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `owner-only-admin-role.spec.ts` — exit 0 —
2/2 lulus: Admin membuka sel Admin lain → "Hanya Owner yang bisa mengubah Admin", peran terkunci, tanpa
"Keluarkan dari workspace"; sel QA tanpa opsi Admin; Owner membuka sel Admin yang sama → bisa diubah,
opsi Admin ada (AC-4.1).

## Quality review (§2A.H)

- Reuse: satu helper `ownedWorkspaceIds` dipakai ketiga jalur server.
- Duplikasi: guard di `applyMemberAssignments` menutup undangan, template, dan impor sekaligus.
- Kode usang: tidak ada.
- Test: test lama tidak diubah; test baru menguji jalur HTTP nyata tanpa mock.
- Dokumentasi: ADR-053, AUTH-018.

Verifier independen: belum — menunggu CI dan review Owner pada PR.
