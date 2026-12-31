# WORK-MUTATION-ROLES — Feature Overview

**Status:** Draft
**Owner:** Product and Engineering
**Last reviewed:** 2026-12-31
**Applicable Policy IDs:** DOC-005, SDLC-001, AUTH-002, AUTH-003, AUTH-009, AUTH-021, AUTH-022, FLOW-014, QA-001

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                                           |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ----------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner, 2026-12-27 (chat) | K9, K12, K13                                                      |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner, 2026-12-27 (chat) | Keputusan arsitektur ditautkan di sana                            |
| 2 PRD             | [product.md](product.md)                                                               | Menunggu persetujuan | G2              | —                        | Memuat pilihan pelaksana bertanda † di ADR                        |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Menunggu persetujuan | G3              | —                        | Jalur: Penuh (WRA 8/16)                                           |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Menunggu persetujuan | bagian G2       | —                        |                                                                   |
| 4 Build           | [phases/](phases/)                                                                     | Draft                | dalam window G3 | —                        | Draf di salinan terpisah atas izin Owner 2026-12-31; belum ada PR |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft                | G5              | —                        | Verifier independen: belum                                        |
| 6 Release & Close | [release.md](release.md)                                                               | Draft                | G6              | —                        | Tier 2, tanpa migrasi                                             |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

Kerjaan hanya diubah orang yang bertanggung jawab atasnya, supaya nama peninjau dan pelaksana di riwayat
bisa dipercaya. Untuk semua peran. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  PO[PO: memberi Subtask QA ke anggota QA] --> QA[QA Feature: meninjau dan mengubah draf]
  DEV[Developer: mengirim kerjaan] --> QA
  QA --> DONE[Selesai, pelaksana terkunci]
  OW[Owner/Admin: mengalihkan kerjaan] --> ROLE[Peran anggota diubah]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                      |
| ------------- | -------------------------------------------- | ------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Peran, batas akses, izin membuat Task |
| PO            | [roles/po.md](roles/po.md)                   | Penugasan dan persetujuan             |
| Developer     | [roles/developer.md](roles/developer.md)     | Kerjaan terkirim ke QA                |
| QA            | [roles/qa.md](roles/qa.md)                   | Hasil tinjauan, draf Test Case        |

User flow per layar ada di [product.md](product.md) §3.

## 4. Data dan Relasi

Tanpa migrasi. Lihat [contracts.md](contracts.md).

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
