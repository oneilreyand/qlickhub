# BE-HYGIENE-TIER2-P2 — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner (`oneilreyand`) pada 2026-12-17 ("opsi b" / "lanjut"); persetujuan ini merupakan Approval Window untuk Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, AI-020, SDLC-001

## 1. Peta phase

```mermaid
flowchart LR
    P1["Phase 1: ADMIN_ROLES, Tier 2 Hygiene & Retire formatProblemDetails<br/>AC-1.1, AC-2.1, AC-3.1, AC-4.1"]
```

| Phase | Tujuan (hasil yang bisa dilihat)                                                                                 | AC                             | WRA  | Bergantung pada                       | Status   |
| ----- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------ | ---- | ------------------------------------- | -------- |
| P1    | Konsolidasi `ADMIN_ROLES`, hapus alias `formatProblemDetails`, bersihkan `any`/tanggal di scope Tier 2 & overlap | AC-1.1, AC-2.1, AC-3.1, AC-4.1 | 5/16 | PR #230 (`BE-DRY-CLEANUP-2`) disjoint | Berjalan |

## 2. Task per phase

### Phase 1 — Konsolidasi ADMIN_ROLES, Tier 2 Hygiene & Retire formatProblemDetails

| Task ID | Layer | Pekerjaan                                                                                                                                        | File/path perkiraan                                                                                                                                                                                                                                  | AC            | Bukti selesai                                              | Assignee        |
| ------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------- | --------------- |
| P1-BE-1 | BE    | Ekspor `ADMIN_ROLES` & `isAdmin` di `policies/shared.ts`; ganti 34 literal `['owner', 'admin']`                                                  | `apps/api/src/policies/**`, `apps/api/src/modules/{auth,mcp,leader,workspaces,tasks,featureReadiness,notifications,testManagement}/**`                                                                                                               | AC-1.1        | Grep 0 literal duplikat tersisa + build + test pass        | Developer Agent |
| P1-BE-2 | BE    | Bersihkan `any`, `as unknown as`, & `.toISOString()` di `auth/sessionManager`, `mcpAuthServer`, `rateLimit`, `app.ts`, dan 6 file Tier 1 non-PR1 | `apps/api/src/modules/notifications/notificationRoutes.ts`, `taskAcceptanceCheckService.ts`, `leaderService.ts`, `workspaces/internal/*`, `modules/auth/sessionManager.ts`, `modules/mcp/mcpAuthServer.ts`, `http/middleware/rateLimit.ts`, `app.ts` | AC-2.1        | `npm run validate` + `apps/api run build` exit 0           | Developer Agent |
| P1-BE-3 | BE/QA | Pensiunkan `formatProblemDetails` dan hapus test alias-nya di `problemDetails.test.ts`                                                           | `apps/api/src/http/problemDetails.ts`, `apps/api/src/http/__tests__/problemDetails.test.ts`                                                                                                                                                          | AC-3.1        | `problemDetails.test.ts` pass + 0 ref tersisa              | Developer Agent |
| P1-FE-1 | FE    | N/A — perubahan backend & SDLC internal saja                                                                                                     | —                                                                                                                                                                                                                                                    | —             | `validate` typecheck web pass                              | N/A             |
| P1-QA-1 | QA    | Jalankan integration suite PostgreSQL lengkap + SDLC/Tier checks + merge-tree anti-conflict                                                      | `apps/api/src/**/__tests__/*.test.ts`                                                                                                                                                                                                                | AC-1.1–AC-4.1 | `test:integration` exit 0 + `sdlc:check` + `quality:check` | Developer/QA    |

WRA Phase 1 (8 dimensi, 0–2): requirement clarity 0 · lapisan 1 · data/migrasi 0 · authorization 1 · contract 0 · ketersinggungan 2 · validasi 1 · eksternal 0 = **5/16**

## 3. Risiko lintas phase

| Risiko                                                              | Phase | Mitigasi / rollback                                                                       |
| ------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------- |
| Potensi konflik squash-merge dengan PR #230 (`BE-DRY-CLEANUP-2`)    | P1    | Pastikan hunk terpisah & cek `git merge-tree` atau rebase setelah PR #230 merge ke `main` |
| Cast middleware rate limit Express v5 gagal typecheck               | P1    | Pertahankan cast boundary `express-rate-limit` jika `tsc --noEmit` membutuhkannya         |
| Perubahan pada `policies/**`, `auth/**`, `mcp/**` mengubah behavior | P1    | Verifikasi seluruh integration suite 189 suites di PostgreSQL + `owner-approved` review   |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                                        | Kapan akan diminta                                                  |
| ----- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| P1    | Merge PR Tier 2 (`AI-020`) memerlukan label `owner-approved`          | Saat PR #2 dibuka — tampilkan daftar file Tier 2 untuk review Owner |
| P1    | Kegagalan tes integrasi baru / bentrok definisi role atau kontrak API | Segera berhenti dan laporkan ke Owner                               |
