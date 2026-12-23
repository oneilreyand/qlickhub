# ROLE-WORKLOAD — Feature Overview

**Status:** Draft
**Owner:** Owner Qlick Hub
**Last reviewed:** 2026-12-23
**Applicable Policy IDs:** DOC-005, SDLC-001, FLOW-011, FLOW-013, AUTH-011, DATA-005, CONTRACT-001, UI-001, UI-003, TEST-001

Beban kerja dihitung dari kerjaan yang belum selesai dan kapasitas yang tersisa, lalu ditampilkan sesuai peran:
persen untuk Developer dan QA, antrean untuk semua. Melanjutkan
[LEADER-PIPELINE-HUB](../LEADER-PIPELINE-HUB/README.md) dan [MY-WORK-REPORT](../MY-WORK-REPORT/README.md).

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status      | Gerbang         | Disetujui oleh / tanggal       | Catatan                                                                    |
| ----------------- | -------------------------------------------------------------------------------------- | ----------- | --------------- | ------------------------------ | -------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui   | G0              | Owner melalui chat, 2026-12-22 |                                                                            |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui   | G1              | Owner melalui chat, 2026-12-22 | ADR: [ADR 056](../../adr/README.md)                                        |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui   | G2              | Owner melalui chat, 2026-12-22 | Gambar P2 disetujui 2026-12-23; gambar P2b dan P3 menunggu                 |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui   | G3              | Owner melalui chat, 2026-12-22 | Jalur: Penuh. "ok setuju" atas W1–W7 dan mulai WL-1                        |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui   | bagian G2       | Owner melalui chat, 2026-12-22 |                                                                            |
| 4 Build           | [phases/](phases/)                                                                     | Draft       | dalam window G3 | —                              | P1 di Production 2026-12-23 (#281); P2 kandidat teruji; P2b–P4 belum mulai |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Belum mulai | G5              | —                              | Verifier: CI + review independen                                           |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai | G6              | —                              |                                                                            |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.

## 1. Tujuan dan Pengguna

Owner dan Admin melihat siapa yang perlu dibantu dan sebabnya, dengan angka yang tidak menyembunyikan kerjaan yang
menumpuk. Setiap orang melihat angka yang sama di laporannya sendiri. Detail: [problem.md](problem.md) dan
[solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Requirement dan AC ber-ID ada di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  PO[PO: effort dan jadwal Subtask] --> DEV[Developer: mengerjakan]
  DEV -->|kirim ke QA: keluar dari beban Developer| QA[QA: siap diuji masuk ke beban QA]
  QA -->|dikembalikan| DEV
  DEV --> OA[Owner / Admin: Beban kerja]
  QA --> OA
  OA -->|bantu atau atur ulang jadwal| PO
```

| Pembaca       | Baca berikutnya                              | Output / handoff                                 |
| ------------- | -------------------------------------------- | ------------------------------------------------ |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Siapa yang perlu dibantu dan sebabnya            |
| PO            | [roles/po.md](roles/po.md)                   | Effort dan jadwal yang terisi; antrean keputusan |
| Developer     | [roles/developer.md](roles/developer.md)     | Beban sendiri di Laporan Saya                    |
| QA            | [roles/qa.md](roles/qa.md)                   | Yang siap diuji dan yang masih menunggu          |

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); bentuk field mengikuti `packages/contracts`, tidak disalin di sini.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

User flow dan state di [product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result → Bug/retest → report → release decision`
