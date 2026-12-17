# BE-HYGIENE-TIER2 — Problem

**Status:** Disetujui
**Applicable Policy IDs:** SDLC-001, DOC-005

## Masalah

Setelah Slice 1 (`BE-DRY-CLEANUP`, Tier 1) membersihkan sebagian besar duplikasi dan export internal-only backend, masih tersisa item kebersihan kode pada jalur Tier 2 (`policies/`, `http/middleware/`, `app.ts`, `modules/mcp/`): satu export mati (`requireWorkspaceAdmin`), literal role `['owner', 'admin', 'po']` yang diulang 47 kali meskipun `PLANNER_ROLES`/`isPlanner` sudah tersedia, duplikasi `validateWorkspaceId`, cek 9 planning field ganda di `taskPolicy.ts`, duplikasi `UUID_PROP` & `guardEnabled` di MCP, inline `problem+json` URL di `app.ts`/`workspaceArchive.ts`/`workspacePolicy.ts`, alias `formatProblemDetails`, serta beberapa export internal-only pada `rateLimit.ts`, `taskLinkPolicy.ts`, dan `modules/mcp/`.

## Bukti

| Temuan                                                 | Bukti primer                                                                                                    | Level |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ----- |
| Export mati `requireWorkspaceAdmin`                    | `apps/api/src/policies/workspacePolicy.ts:140` (0 referensi repo)                                               | E1    |
| Literal `['owner', 'admin', 'po']` berulang 47×        | Hasil grep di `policies/`, routes, dan services                                                                 | E1    |
| Duplikasi `validateWorkspaceId`                        | `capacityRoutes.ts:11` dan `workQueueRoutes.ts:11`                                                              | E1    |
| Duplikasi cek 9 planning fields                        | `apps/api/src/policies/taskPolicy.ts:136-146` dan `184-194`                                                     | E1    |
| Duplikasi `UUID_PROP` & `guardEnabled` di MCP          | `mcpReadToolRegistrations.ts:48`, `mcpWriteToolRegistrations.ts:80`, `mcpRoutes.ts:59`, `mcpOAuthRoutes.ts:199` | E1    |
| Inline `problem+json` dan alias `formatProblemDetails` | `app.ts`, `workspaceArchive.ts`, `workspacePolicy.ts`, `requireTaskReadAccess.ts`, `problemDetails.ts`          | E1    |

## Pihak Terdampak

| Peran             | Dampak                                                                              | Catatan           |
| ----------------- | ----------------------------------------------------------------------------------- | ----------------- |
| Developer / Agent | Mengurangi beban pemeliharaan dan risiko divergensi aturan role atau error envelope | Tidak mengubah UX |
| Owner / Admin     | Perlu review diff Tier 2 dan memasang label `owner-approved`                        | Sesuai ADR-028    |

## Dampak Bila Tidak Dikerjakan

Definisi role planner, format error RFC 9457, dan validasi parameter tetap tersebar di banyak file, meningkatkan risiko salah ubah ketika aturan produk berubah di masa mendatang.

## Metrik Sukses

| Metrik                                                 | Baseline (pasca Slice 1) | Target | Cara ukur                |
| ------------------------------------------------------ | ------------------------ | ------ | ------------------------ |
| Unused/internal-only exported values                   | 10                       | 0      | Audit AST `apps/api/src` |
| Exact duplicate function bodies (≥120 chars)           | 1                        | 0      | Audit AST `apps/api/src` |
| Literal `['owner', 'admin', 'po']` di luar `shared.ts` | 46                       | 0      | `grep` `apps/api/src`    |
| Inline `api.qa-hub.com/errors/`                        | 10                       | 0      | `grep` `apps/api/src`    |

## Bukan Scope

- Tidak mengubah aturan authorization, RBAC, atau kontrak API.
- Tidak memecah file _god services_ maupun menambah dependensi (`knip`/`jscpd`) atau mengubah `eslint.config.mjs`.

## Unknown

Tidak ada untuk scope refactor internal ini.
