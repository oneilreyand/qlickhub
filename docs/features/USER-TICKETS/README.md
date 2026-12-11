# USER-TICKETS — Feature Overview

**Status:** Active
**Owner:** Owner Qlick Hub
**Last reviewed:** 2026-12-08
**Applicable Policy IDs:** DOC-005, SDLC-001, AUTH-013, AUTH-017, DATA-005, DOC-002

Bagian dari program [BUG-INTAKE-SLA](../../plans/BUG_INTAKE_SLA_PROGRAM_PLAN.md) (TK-P1–TK-P3).

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal                        | Catatan                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner (reyand), 2026-12-01                      | G0 program BUG-INTAKE-SLA                                                                            |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner (reyand), 2026-12-01                      | D2, D3, D5–D7; ADR: [ADR 049](../../adr/README.md) (Accepted)                                        |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui            | G2              | Owner (reyand), 2026-12-08                      | U3: tanpa kolom kontak di TK-P1; kanal: daftar tetap + Lainnya                                       |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui            | G3              | Owner (reyand), 2026-12-09                      | Jalur: Penuh; Approval Window TK-P1                                                                  |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui            | bagian G2       | Owner (reyand), 2026-12-08                      |                                                                                                      |
| 4 Build           | [phases/](phases/)                                                                     | Draft                | dalam window G3 | Owner (reyand), 2026-12-11 — merge #165 (TK-P1) | TK-P1 rilis (#165); TK-P2/TK-P3 kandidat teruji ([02](phases/PHASE-02.md), [03](phases/PHASE-03.md)) |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Menunggu persetujuan | G5              | —                                               | Bukti lengkap; verifier independen belum                                                             |
| 6 Release & Close | [release.md](release.md)                                                               | Menunggu persetujuan | G6              | —                                               | Merge/deploy + verifikasi Production tercatat; menunggu QA sign-off + keputusan PO                   |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

Keluhan pengguna akhir dicatat sebagai tiket dengan jam masuk dan severity, dijadikan bug atau digabung
ke bug yang ada, dan diikuti sampai perbaikan terverifikasi di production. Detail:
[problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  SUP[Support: catat tiket] --> QA[QA / Owner / Admin: tinjau]
  QA -->|jadikan bug / gabung| BUG[Bug user_ticket]
  QA -->|tutup + alasan| CL[Tiket ditutup]
  BUG --> DEV[Developer: perbaikan] --> RT[QA: retest + rilis]
  RT --> DONE[Tiket selesai; Support mengabari user]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                    |
| ------------- | -------------------------------------------- | ----------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Batas workspace dan akses           |
| Support       | [product.md](product.md) §3                  | Tiket tercatat dan status ke user   |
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

User flow dan wireframe per state di [product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result →
Bug/retest → report → release decision`
