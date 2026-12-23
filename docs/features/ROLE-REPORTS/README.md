# ROLE-REPORTS — Feature Overview

**Status:** Draft
**Owner:** Owner Qlick Hub
**Last reviewed:** 2026-12-22
**Applicable Policy IDs:** DOC-005, SDLC-001, FLOW-013, AUTH-011, AUTH-013, QA-004, DATA-001, DATA-005, CONTRACT-001, UI-001, UI-003, TEST-001

Laporan Saya diubah dari satu tampilan untuk semua orang menjadi laporan per peran: Developer, QA, dan
PO (juga Owner/Admin yang merencanakan). Melanjutkan [MY-WORK-REPORT](../MY-WORK-REPORT/README.md).

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status      | Gerbang         | Disetujui oleh / tanggal       | Catatan                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------- | ----------- | --------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui   | G0              | Owner melalui chat, 2026-12-22 | Audit laporan per peran                                                                                                |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui   | G1              | Owner melalui chat, 2026-12-22 | ADR: [ADR 055](../../adr/README.md)                                                                                    |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui   | G2              | Owner melalui chat, 2026-12-22 | Gambar: [design](design/README.md)                                                                                     |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui   | G3              | Owner melalui chat, 2026-12-22 | Jalur: Penuh. Permintaan Owner: "bisa kita update laporan saya per role ubah uinya sesuai dengan gambar uinya"         |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui   | bagian G2       | Owner melalui chat, 2026-12-22 |                                                                                                                        |
| 4 Build           | [phases/](phases/)                                                                     | Draft       | dalam window G3 | —                              | P1 di Production 2026-12-22 (#276); P2a di main 2026-12-22 (#278); P2b di Production 2026-12-23 (#282); P3 belum mulai |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Belum mulai | G5              | —                              | Verifier: CI + review independen; UAT dengan akun QA dan PO belum dilakukan                                            |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai | G6              | —                              |                                                                                                                        |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.

## 1. Tujuan dan Pengguna

Setiap orang langsung melihat apa yang harus ia kerjakan sekarang, apa yang sedang menunggu orang lain,
dan apa yang sudah selesai, dengan angka yang tidak menyalahkan orang yang sedang menunggu. Detail:
[problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Requirement dan AC ber-ID ada di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  DEV[Developer: Giliran kamu] -->|kirim ke QA| QA[QA: Review dan uji]
  QA -->|minta perbaikan atau Bug| DEV
  QA -->|sign-off| PO[PO: Putuskan rilis]
  DEV -->|pertanyaan| PO
  PO -->|jawaban, Brief, Requirement| DEV
  PO --> REL[Siap masuk rilis]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                                                 |
| ------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Bagian Feature; pantauan tim tetap di Leader Hub                 |
| PO            | [roles/po.md](roles/po.md)                   | Keputusan, pertanyaan, progres Feature, Feature siap masuk rilis |
| Developer     | [roles/developer.md](roles/developer.md)     | Urutan kerjaan dan yang sedang menunggu orang lain               |
| QA            | [roles/qa.md](roles/qa.md)                   | Review, retest, uji, dan penahan sign-off                        |

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); bentuk field mengikuti `packages/contracts`, tidak disalin di sini.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Halaman `/my-report` mengikuti [gambar per peran](design/README.md). User flow dan state di
[product.md](product.md) §3–§4.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result → Bug/retest → report → release decision`
