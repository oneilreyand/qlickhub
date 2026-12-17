# BE-HYGIENE-TIER2 — Testing & Evidence

**Status:** Selesai
**Applicable Policy IDs:** AI-003, AI-004, AI-008, TEST-001, DOC-005

## Strategi Pengujian

| AC                                                                 | Bukti Minimum                                                         | Level   | Perintah                                                                                          |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| AC-1.1 Tidak ada regresi RBAC, middleware, MCP, atau respons error | Policy unit tests + API PostgreSQL integration tests                  | E2 / E3 | `npm --prefix apps/api run test:integration`                                                      |
| AC-1.2 Seluruh target cleanup Tier 2 bersih                        | Audit AST + grep `['owner', 'admin', 'po']` & `api.qa-hub.com/errors` | E1 / E2 | Skrip AST read-only & grep                                                                        |
| AC-1.3 Validasi repo dan gerbang SDLC lulus                        | `validate`, `build`, `sdlc:check`                                     | E2      | `npm run validate && npm --prefix apps/api run build && npm run sdlc:check -- --base origin/main` |

## Hasil Eksekusi

- `rm -rf apps/api/dist && npm run validate` — exit 0 (`docs:check` 12/12 pass, `docsys:test` 25 pass / 0 fail / 4 skip browser unavailable, `docs:completeness` 0 gap baru, `eslint` 0 error / 15 warning FE eksisting, `typecheck` contracts+api+web 0 error).
- `npm --prefix apps/api run test:integration` (clean `apps/api/dist`) — exit 1 (`885 pass / 1 fail / 0 skip` dari 886 test / 189 suites). Satu-satunya kegagalan adalah tabel lokal pra-eksisting `requirement_code_renames` di `qa_management_test` pada `dataApiLockdownMigration.test.ts` (bukan akibat Slice 1 maupun Slice 2).
- Audit AST & grep pasca Slice 1 + Slice 2:
  - Verified unused/internal-only exported values: `59 → 0`
  - Exact duplicate function bodies (≥120 chars): `6 → 0`
  - Logic code clones (≥12 normalized lines): `14 → 3`
  - Literal `['owner', 'admin', 'po']` di luar `policies/shared.ts`: `46 → 0`
  - Inline `api.qa-hub.com/errors`: `16 → 0`
  - Definisi regex UUID di luar `utils/validation.ts`: `11 → 0`
  - Explicit `any`: `91 → 72`
  - Alias `formatProblemDetails`: `0` pemakai produksi (dipertahankan sementara hanya karena `problemDetails.test.ts` masih mengujinya secara langsung).
