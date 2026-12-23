# BUG-VERIFY-WITH-EVIDENCE — Feature Overview

**Status:** Draft
**Owner:** Product and Engineering
**Last reviewed:** 2026-12-24
**Applicable Policy IDs:** DOC-005, SDLC-001, QA-003, QA-007, QA-008, QA-011, QA-012, AUTH-009, DATA-007, AI-020

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                           |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Menunggu persetujuan | G0              | —                        | Audit alur QA 2026-12-23                          |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Menunggu persetujuan | G1              | —                        | ADR di solution.md                                |
| 2 PRD             | [product.md](product.md)                                                               | Menunggu persetujuan | G2              | —                        |                                                   |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Menunggu persetujuan | G3              | —                        | Jalur: Penuh; P1 membawa migrasi                  |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Menunggu persetujuan | bagian G2       | —                        |                                                   |
| 4 Build           | [phases/](phases/)                                                                     | Belum mulai          | dalam window G3 | —                        | Dimulai setelah PR rencana ini di-merge Owner     |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Belum mulai          | G5              | —                        | Verifier: CI + review Owner pada PR               |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai          | G6              | —                        | Tier 2; migrasi dijalankan Owner sebelum merge P1 |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

QA bisa memverifikasi bug yang tidak berasal dari hasil uji, dengan bukti gambar atau video yang tersegel.
Sekarang bug itu berhenti di "Menunggu retest" selamanya. Detail: [problem.md](problem.md) dan
[solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  SRC[Temuan Developer, bug production, tiket, catatan QA] --> DEV[Developer: perbaikan]
  DEV --> Q{Bug berasal dari hasil uji?}
  Q -->|ya| RT[Retest di Test Case asal]
  Q -->|tidak| VF[QA: verifikasi dengan bukti]
  VF -->|lulus| OK[Terverifikasi: gate rilis dan tiket terbuka]
  VF -->|gagal| DEV
  RT --> OK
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

User flow dan wireframe per state di [product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result →
Bug/retest → report → release decision`
