# BE-HYGIENE-TIER2-P2 — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner (`oneilreyand`) pada 2026-12-17 ("opsi b" / "lanjut")
**Applicable Policy IDs:** SDLC-001, AI-020, DOC-005

## 1. Masalah

Pasca PR #224 (`BE-DRY-CLEANUP`), PR #225 (`BE-HYGIENE-TIER2`), dan PR #230 (`BE-DRY-CLEANUP-2`, Tier 1), backend API masih menyebar 34 literal `['owner', 'admin']` di `policies/`, `modules/`, dan routes, masih mempertahankan alias legacy `formatProblemDetails` yang hanya dipakai test unit-nya sendiri, serta masih menyisakan cast `any` / `as unknown as` dan konversi tanggal manual di jalur Tier 2 serta 6 file Tier 1 yang sengaja dipisahkan dari PR #230 agar tidak memicu konflik squash-merge.

## 2. Bukti masalah

| Bukti                                                                                              | Sumber                                                                                                                                | Level |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 34 literal `['owner', 'admin']` tersebar di policy, route guard, dan service                       | `apps/api/src/policies/{releaseDecisionPolicy,featureReadinessPolicy}.ts`, `workspaceRoutes.ts`, `modules/auth/`, `modules/mcp/`, dll | E1    |
| 22 kemunculan `any` dan cast `as unknown as` pada `notificationRoutes.ts`, `leaderService.ts`, dll | `scripts` audit `clones_and_smells.mjs` pasca PR #230                                                                                 | E2    |
| `formatProblemDetails` tidak lagi memiliki pemanggil produksi (hanya 1 test unit legacy)           | `apps/api/src/http/problemDetails.ts:193`, `apps/api/src/http/__tests__/problemDetails.test.ts:168-187`                               | E1/E2 |

## 3. Siapa yang terdampak

| Role                   | Situasi                                                              | Seberapa sering           | Dampak                                                               |
| ---------------------- | -------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------- |
| Owner / Admin          | Mengaudit batas otorisasi & keamanan Tier 2                          | Setiap perubahan RBAC     | Risiko inkonsistensi bila daftar role admin tersebar di 34 lokasi    |
| Developer / Maintainer | Menulis controller, policy, session query, dan middleware rate limit | Setiap fitur backend baru | Boilerplate cast `req as any` dan `where: any` menyembunyikan bug TS |
| QA                     | Memverifikasi konsistensi error envelope dan guard RBAC              | Setiap rilis              | Fungsi kompatibilitas lama dan inkonsistensi guard sulit dilacak     |

## 4. Bila tidak dikerjakan

- Penambahan/perubahan kebijakan peran admin berisiko terlewat di salah satu dari 34 lokasi literal `['owner', 'admin']`.
- Helper error legacy `formatProblemDetails` membingungkan maintainer baru karena tidak dipakai di rute mana pun.
- Cast `any` dan `as unknown as` terus menumpulkan type checking pada rute notifikasi, pemeriksaan task acceptance, service leader, serta sesi/otorisasi.

## 5. Metrik sukses

| Metrik                                | Baseline saat ini      | Target                                                                                       | Cara mengukur                                                |
| ------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Literal duplikat `['owner', 'admin']` | 34 kemunculan          | Terpusat via `ADMIN_ROLES` / helper                                                          | Grep seluruh `apps/api/src` (hanya definisi kanonis + authz) |
| Kemunculan `any` pada scope PR 2      | 22 kemunculan          | 0 pada `notificationRoutes`, `leaderService`, `taskAcceptanceCheckService`, `sessionManager` | Audit `clones_and_smells.mjs`                                |
| Alias legacy `formatProblemDetails`   | 1 fungsi mati + 1 test | Pensiun (0 referensi tersisa)                                                                | Grep + `analyze_api.mjs`                                     |
| Regresi integrasi PostgreSQL          | 886/886 pass (0 fail)  | 886/886 (atau 885/885 pasca pensiun 1 test alias) pass, 0 fail                               | `npm --prefix apps/api run test:integration`                 |

## 6. Batasan dan di luar scope

- Tidak mengubah aturan RBAC atau memperluas/mempersempit izin role manapun.
- Tidak mengubah signature endpoint HTTP, payload `@qlick/contracts`, atau skema database PostgreSQL.
- Cast library boundary `express-rate-limit` v4-types vs Express 5 (`rateLimit.ts`, `featureSpecAiRateLimit.ts`) serta dekomposisi arsitektur besar (`mcpToolRegistrations`, `testManagementService`, `bugService`) berada di luar scope PR ini.

## 7. Unknown

| Pertanyaan                                                        | Mengapa penting                               | Siapa bisa menjawab             |
| ----------------------------------------------------------------- | --------------------------------------------- | ------------------------------- |
| Tidak ada unknown terbuka; seluruh scope disetujui pada "opsi b". | Memastikan PR tetap fokus dan zero-regression | Owner (`oneilreyand`) — selesai |
