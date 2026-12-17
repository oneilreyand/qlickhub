# QA-KPI-DATA — Feature Overview

**Status:** Draft
**Owner:** Owner Qlick Hub
**Last reviewed:** 2026-12-17
**Applicable Policy IDs:** DOC-005, SDLC-001, QA-011, QA-012, RELEASE-002, RELEASE-005, AI-001, AI-021

Data kerja QA yang dibutuhkan untuk menghitung KPI QA 2027 dari qlickHub: tahap 1 (field Test Case dan Bug)
dan tahap 2 (entitas Rilis per produk). Perhitungan skor KPI sendiri **di luar scope** Feature ini.

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal   | Catatan                                                                      |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | -------------------------- | ---------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner (reyand), 2026-12-17 | Chat "Pakai semua rekomendasi" atas rencana tahap 1 & 2                      |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner (reyand), 2026-12-17 | D1–D9 sesuai rekomendasi; produk = Workspace; [ADR 054](../../adr/README.md) |
| 2 PRD             | [product.md](product.md)                                                               | Menunggu persetujuan | G2              |                            |                                                                              |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Menunggu persetujuan | G3              |                            | Satu PR per phase (Owner, 2026-12-17)                                        |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Menunggu persetujuan | bagian G2       |                            |                                                                              |
| 4 Build           | [phases/](phases/)                                                                     | Belum mulai          | dalam window G3 |                            | KD-P1, KD-P2, KD-P3                                                          |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Belum mulai          | G5              |                            |                                                                              |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai          | G6              |                            |                                                                              |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

KPI QA 2027 (brief serah terima, 17 Des 2026) dihitung dari dokumen kerja harian. Feature ini menambahkan
data kerja yang belum ada di qlickHub — risiko kritis TC, scope bug, field bug produksi, tanggal PRD,
label severity, dan Rilis per produk — supaya KPI kelak bisa dihitung dari qlickHub, bukan diketik.
Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Link Requirement dan AC ber-ID di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  PRD[QA: PRD diterima → direview] --> TC[QA: Test Case + risiko kritis]
  TC --> BUG[QA: bug + scope + severity]
  BUG --> RD[PO: keputusan rilis per Feature]
  RD --> REL[Rilis produk: fitur, Go/No-Go QA, persetujuan PO, tanggal rilis]
  REL --> GATE{{Gate Q3 dihitung server}}
  REL --> PB[QA: bug produksi ≤30 hari + penyebab lolos + TC baru]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                                   |
| ------------- | -------------------------------------------- | -------------------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Koreksi tanggal PRD, kelola Rilis                  |
| PO            | [roles/po.md](roles/po.md)                   | Persetujuan Rilis                                  |
| Developer     | [roles/developer.md](roles/developer.md)     | Tidak ada langkah baru                             |
| QA            | [roles/qa.md](roles/qa.md)                   | Tanggal PRD, TC, scope bug, bug produksi, Go/No-Go |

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

`Brief KPI QA 2027 → Problem → Solution/ADR 054 → Requirement → AC → Phase → Task BE/FE/MCP → contract/code →
Test Result → report → release decision`
