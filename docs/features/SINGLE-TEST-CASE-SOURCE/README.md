# SINGLE-TEST-CASE-SOURCE — Feature Overview

**Status:** Draft
**Owner:** Product and Engineering
**Last reviewed:** 2026-12-23
**Applicable Policy IDs:** DOC-005, SDLC-001, QA-001, QA-002, QA-007, AI-020

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ----------------------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner, 2026-12-23 (chat) | Audit akses Test Case                                                                     |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner, 2026-12-23 (chat) | Opsi A; ADR P2: [aktivasi butuh AC](../../adr/ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md) |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui            | G2              | Owner, 2026-12-23 (chat) |                                                                                           |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui            | G3              | Owner, 2026-12-23 (chat) | Jalur: Standar (WRA 8/16)                                                                 |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui            | bagian G2       | Owner, 2026-12-23 (chat) |                                                                                           |
| 4 Build           | [phases/](phases/)                                                                     | Selesai              | dalam window G3 | Owner, 2026-12-23 (chat) | P1 rilis; P2 kandidat teruji                                                              |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Menunggu persetujuan | G5              | —                        | Verifier: CI + review Owner pada PR                                                       |
| 6 Release & Close | [release.md](release.md)                                                               | Draft                | G6              | —                        | Tier 2; migrasi 112 sebelum merge                                                         |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

Test Case hanya punya satu sumber, yaitu Test Case milik QA. Jalur lama yang bisa menulis Test Case
dan status "lulus" tanpa Test Run dihapus, dan data yang telanjur masuk ke sana dipindahkan menjadi
draf QA. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  OA[Owner / Admin: workspace guard] --> PO[PO: scope and acceptance criteria]
  PO --> DEV[Developer: implementation candidate]
  DEV --> QA[QA: test evidence and sign-off]
  QA -->|passed| PO
  QA -->|failed / Bug| DEV
  PO --> REL[Release decision]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                    |
| ------------- | -------------------------------------------- | ----------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Batas workspace dan akses           |
| PO            | [roles/po.md](roles/po.md)                   | Scope disetujui dan keputusan rilis |
| Developer     | [roles/developer.md](roles/developer.md)     | Kandidat dan bukti implementasi     |
| QA            | [roles/qa.md](roles/qa.md)                   | Test result, Bug/retest, sign-off   |

User flow per layar ada di [product.md](product.md) §3.

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); jangan menyalin field kontrak.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Tidak ada layar baru; lihat [product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result →
Bug/retest → report → release decision`
