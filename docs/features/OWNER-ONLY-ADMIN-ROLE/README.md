# OWNER-ONLY-ADMIN-ROLE — Feature Overview

**Status:** Draft
**Owner:** Product and Engineering
**Last reviewed:** 2026-12-16
**Applicable Policy IDs:** DOC-005, SDLC-001, AUTH-002, AUTH-018

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                     |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner, 2026-12-15 (chat) | F11 UX-POLISH-AUDIT                         |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner, 2026-12-16 (chat) | Opsi B; keputusan arsitektur di solution.md |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui            | G2              | Owner, 2026-12-16 (chat) |                                             |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui            | G3              | Owner, 2026-12-16 (chat) | Jalur: Standar (WRA 6/16)                   |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui            | bagian G2       | Owner, 2026-12-16 (chat) |                                             |
| 4 Build           | [phases/](phases/)                                                                     | Selesai              | dalam window G3 | Owner, 2026-12-16 (chat) | P1 kandidat teruji                          |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Menunggu persetujuan | G5              | —                        | Verifier: CI + review Owner pada PR         |
| 6 Release & Close | [release.md](release.md)                                                               | Draft                | G6              | —                        | Tier 2                                      |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

Hanya Owner Workspace yang boleh memberi peran Admin, mengubah peran Admin, atau menghapus Admin,
agar Admin tidak bisa saling menurunkan. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  OW[Owner: kelola Admin] --> AD[Admin: kelola PO, Developer, QA, Support]
  AD -->|perlu Admin baru| OW
```

| Pembaca       | Baca berikutnya                              | Output / handoff            |
| ------------- | -------------------------------------------- | --------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Batas siapa mengelola Admin |
| PO            | [roles/po.md](roles/po.md)                   | Tidak ada perubahan         |
| Developer     | [roles/developer.md](roles/developer.md)     | Tidak ada perubahan         |
| QA            | [roles/qa.md](roles/qa.md)                   | Tidak ada perubahan         |

User flow per layar ada di [product.md](product.md) §3.

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); jangan menyalin field kontrak.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

User flow dan wireframe per state di [product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result →
Bug/retest → report → release decision`
