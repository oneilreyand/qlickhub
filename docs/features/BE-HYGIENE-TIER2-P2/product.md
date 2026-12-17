# BE-HYGIENE-TIER2-P2 — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner (`oneilreyand`) pada 2026-12-17
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, SDLC-001, SDLC-002, AI-020, TEST-001

## 1. Tujuan dan pengguna

Memastikan basis kode backend Qlick Hub bebas dari duplikasi literal role `['owner', 'admin']`, alias fungsi error legacy mati (`formatProblemDetails`), serta cast `any` / `as unknown as` dan pemformatan tanggal manual pada jalur Tier 2 beserta file yang beririsan dengannya, tanpa mengubah perilaku API maupun aturan authorization. Pengguna utama dokumen ini adalah Maintainer/Developer, QA, dan Owner saat meninjau PR Tier 2.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                                                                   | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                                                                                                | Role           | Bukti minimum (E-level)                      |
| ------ | ----------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------------------------- |
| REQ-1  | Konstanta peran admin kanonis di `policies/shared.ts`                         | AC-1.1 | Given `ADMIN_ROLES` dan helper `isAdmin` / `isWorkspaceAdminOrOwner`, When memeriksa seluruh `apps/api/src`, Then 34 literal `['owner', 'admin']` digantikan secara seragam tanpa mengubah keputusan akses                                                                                | Developer / QA | E1/E3 — grep audit + `test:integration` pass |
| REQ-2  | Pembersihan cast `any`, `as unknown as`, & konversi tanggal ISO di scope PR 2 | AC-2.1 | Given `notificationRoutes`, `taskAcceptanceCheckService`, `leaderService`, `memberAccess`, `memberExpiry`, `workspaceMembership`, `sessionManager`, `mcpAuthServer`, `app.ts`, When typecheck dan build dijalankan, Then `npm run validate` dan `apps/api run build` lulus dengan 0 error | Developer      | E2 — `validate` + `apps/api run build`       |
| REQ-3  | Pemensiunan alias legacy `formatProblemDetails`                               | AC-3.1 | Given fungsi `formatProblemDetails` hanya dipakai oleh test unit-nya sendiri, When fungsi dan test alias tersebut dihapus, Then `problemDetails.test.ts` tetap lulus seluruh test `toProblemDetail` & `sendProblemDetails` dan `analyze_api.mjs` mencatat 0 pemanggil tersisa             | Developer / QA | E1/E2 — grep + `problemDetails.test.ts` pass |
| REQ-4  | Tidak ada regresi fungsional, RBAC, atau PostgreSQL & patuh SDLC Tier 2       | AC-4.1 | Given migrasi PostgreSQL dan suite integrasi API lengkap, When menjalankan `test:integration` pada `qa_management_test`, Then seluruh suite lulus tanpa error baru dan SDLC Tier 2 gate menandai PR untuk label `owner-approved`                                                          | QA / Owner     | E3 — `test:integration` + `checkTier`/`sdlc` |

## 3. User flow

Tidak ada perubahan user flow UI; perubahan murni refactor internal backend dan dokumentasi SDLC.

```mermaid
flowchart TD
    A["Developer: refactor ADMIN_ROLES & hygiene Tier 2"] --> B{"Validasi TS, lint, SDLC & integration test"}
    B -->|pass| C["Buka PR Tier 2 + auto-merge"]
    B -->|gagal| A
    C --> D["Owner: review & tambah label owner-approved"]
    D --> E["CI hijau -> squash merge ke main"]
```

| Langkah | Layar / route | Aksi user                 | Respons sistem                                               | AC terkait |
| ------- | ------------- | ------------------------- | ------------------------------------------------------------ | ---------- |
| 1       | GitHub PR     | Developer mendorong PR #2 | `checkTier` mendeteksi jalur Tier 2, auto-merge tunggu label | AC-4.1     |
| 2       | GitHub PR     | Owner meninjau diff       | Owner memberi label `owner-approved` lalu merge jalan        | AC-1.1–4.1 |

## 4. Wireframe per state

Tidak berlaku — tidak ada perubahan antarmuka web (`apps/web`).

### Komponen Atomic

Tidak berlaku — tidak ada perubahan komponen Atomic frontend.

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Perubahan perilaku endpoint HTTP, payload `@qlick/contracts`, atau migrasi database.
- Dekomposisi arsitektur besar (Opsi C: pemecahan file besar `mcpToolRegistrations`, `testManagementService`, `bugService`, repository-service split controller lama).
- Cast kompatibilitas library pihak ketiga `express-rate-limit` terhadap tipe Express v5 di `rateLimit.ts` / `featureSpecAiRateLimit.ts`.

## 7. Unknown yang tersisa

| Pertanyaan                | Memengaruhi AC | Status                             |
| ------------------------- | -------------- | ---------------------------------- |
| Tidak ada unknown terbuka | —              | Diputuskan pada persetujuan Opsi B |
