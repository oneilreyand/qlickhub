# BE-HYGIENE-TIER2-P2 — Feature Overview

**Status:** Active
**Owner:** Owner (oneilreyand)
**Last reviewed:** 2026-12-17
**Applicable Policy IDs:** DOC-005, SDLC-001, SDLC-002, AI-020, TEST-001

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status    | Gerbang         | Disetujui oleh / tanggal         | Catatan                                       |
| ----------------- | -------------------------------------------------------------------------------------- | --------- | --------------- | -------------------------------- | --------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui | G0              | Owner (oneilreyand) / 2026-12-17 | Audit lanjutan Opsi B pasca BE-DRY-CLEANUP-2  |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui | G1              | Owner (oneilreyand) / 2026-12-17 | Refactor Tier 2 + ADMIN_ROLES terpisah        |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui | G2              | Owner (oneilreyand) / 2026-12-17 | Konsolidasi internal tanpa ubah perilaku/RBAC |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui | G3              | Owner (oneilreyand) / 2026-12-17 | Jalur: Standar (WRA 5/16)                     |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui | bagian G2       | Owner (oneilreyand) / 2026-12-17 | Tidak mengubah contract atau izin role        |
| 4 Build           | [phases/PHASE-01.md](phases/PHASE-01.md)                                               | Draft     | dalam window G3 | —                                | Branch `refactor/be-hygiene-tier2-p2`         |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft     | G5              | —                                | Menunggu hasil verifikasi lokal & CI          |
| 6 Release & Close | [release.md](release.md)                                                               | Draft     | G6              | —                                | Tier 2: wajib label `owner-approved`          |

## 1. Tujuan dan Pengguna

Menyelesaikan konsolidasi peran admin melalui `ADMIN_ROLES` di `apps/api/src/policies/shared.ts` (menggantikan 34 literal `['owner', 'admin']`), memensiunkan alias legacy `formatProblemDetails` di `apps/api/src/http/problemDetails.ts` beserta test alias-nya, dan membersihkan sisa cast `any` / `as unknown as` serta pemformatan tanggal manual pada jalur Tier 2 dan file terkait yang dipisahkan dari PR 1 (`BE-DRY-CLEANUP-2`). Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Refactor internal backend tanpa perubahan perilaku produk, skema database, shared contract, atau hak akses role efektif. Detail AC di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  OA[Owner / Admin: label owner-approved PR Tier 2] --> DEV[Developer / Agent: konsolidasi Tier 2]
  DEV --> CI[CI: validate, build, sdlc:check, integration tests]
  CI --> OA
```

| Pembaca       | Baca berikutnya                              | Output / handoff                        |
| ------------- | -------------------------------------------- | --------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Review diff Tier 2 dan label merge      |
| PO            | [roles/po.md](roles/po.md)                   | Konfirmasi tidak ada perubahan perilaku |
| Developer     | [roles/developer.md](roles/developer.md)     | Konsolidasi `ADMIN_ROLES` dan bukti tes |
| QA            | [roles/qa.md](roles/qa.md)                   | Bukti tidak ada regresi API/RBAC        |

## 4. Data dan Relasi

Tidak ada perubahan skema, tabel, relasi, atau migrasi database. Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Tidak ada perubahan endpoint maupun skema `@qlick/contracts`. Lihat [contracts.md](contracts.md).

## 6. Authorization

Tidak ada perubahan aturan RBAC atau cakupan izin role; `ADMIN_ROLES` di `apps/api/src/policies/shared.ts` memusatkan himpunan `['owner', 'admin']` dengan semantik identik. Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Tidak berlaku (backend internal saja, tidak ada perubahan UI).

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md). PR masuk kategori **Tier 2** (`AI-020`) karena mengubah file pada `policies/**`, `http/middleware/**`, `modules/auth/**`, `modules/mcp/**`, dan `app.ts`, sehingga menunggu label `owner-approved` dari Owner sebelum merge.

## 10. Traceability

`Problem → Solution → Product/AC → Breakdown → PHASE-01 → ADMIN_ROLES & Tier 2 hygiene refactor → Test Results → Tier 2 PR (menunggu owner-approved)`
