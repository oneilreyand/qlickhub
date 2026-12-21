# AUTH-SINGLE-QUERY — Feature Overview

**Status:** Active
**Owner:** Product & Engineering
**Last reviewed:** 2026-12-21
**Applicable Policy IDs:** DOC-005, DOC-006, SDLC-001, SDLC-002, PERF-001, DATA-001, DATA-006, AUTH-001, AUTH-002, AUTH-005, TEST-001, AI-009, AI-020

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status    | Gerbang         | Disetujui oleh / tanggal | Catatan                                      |
| ----------------- | -------------------------------------------------------------------------------------- | --------- | --------------- | ------------------------ | -------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui | G0              | Owner / 2026-12-21       | "ok jalankan" (P4 dari rencana performa)     |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui | G1              | Owner / 2026-12-21       | ADR: Tidak perlu — tanpa perubahan policy    |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui | G2              | Owner / 2026-12-21       | Keamanan `AUTH-001` & `AUTH-005` tetap       |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui | G3              | Owner / 2026-12-21       | Jalur: Standar (WRA 5/16)                    |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui | bagian G2       | Owner / 2026-12-21       | Join aman tanpa kolom rahasia                |
| 4 Build           | [phases/PHASE-01.md](phases/PHASE-01.md)                                               | Selesai   | dalam window G3 | Owner / 2026-12-21       | PR #265 (`32adb06e`) merged                  |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft     | G5              | Menunggu verifikasi E4   | CI #265 hijau (verify/e2e/owner-gate/Vercel) |
| 6 Release & Close | [release.md](release.md)                                                               | Draft     | G6              | Menunggu E4 & penutupan  | Tier 2 (`owner-approved`), live di produksi  |

## 1. Tujuan dan Pengguna

Menggabungkan pengecekan sesi aktif dan profil pengguna menjadi satu query SQL (`LEFT OUTER JOIN "users"`) di middleware `authenticate` serta memakai ulang `req.authUser` pada `GET /v1/auth/session`. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Lihat [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  REQ[Authenticated Request] --> MW[authenticate middleware]
  MW -->|1 SELECT JOIN users| DB[(PostgreSQL)]
  DB -->|session + safe user fields| MW
  MW -->|attach req.user & req.authUser| RT[Route Handler / /auth/session]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                       |
| ------------- | -------------------------------------------- | -------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Label `owner-approved` untuk PR Tier 2 |
| PO            | [roles/po.md](roles/po.md)                   | Tidak ada perubahan alur PO            |
| Developer     | [roles/developer.md](roles/developer.md)     | Kontrak internal `req.authUser`        |
| QA            | [roles/qa.md](roles/qa.md)                   | Regresi `SESSION_OVERRIDDEN` & `401`   |

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md). Tidak ada perubahan kontrak publik.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Tidak ada perubahan UI.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`PROD-LATENCY-FOLLOWUP (5) → AUTH-SINGLE-QUERY → problem.md → solution.md → product.md → breakdown.md → PHASE-01.md → sessionManager/authenticate/auth.routes → captureSql PostgreSQL → PR Tier 2`
