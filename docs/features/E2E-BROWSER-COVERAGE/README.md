# E2E-BROWSER-COVERAGE — Browser QA coverage

**Status:** Active
**Owner:** Codex; execution handoff to Antigravity
**Last reviewed:** 2026-11-19
**Applicable Policy IDs:** AI-002, AI-004, AI-009, AI-014, DOC-005, SDLC-001, SDLC-002, TEST-001, UI-003

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui            | G0              | Owner, 2026-11-19        | Persetujuan paket `E2E-BROWSER-COVERAGE`                                                                           |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui            | G1              | Owner, 2026-11-19        | Playwright yang sudah ada                                                                                          |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui            | G2              | Owner, 2026-11-19        | AC1–AC4 dalam plan                                                                                                 |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui            | G3              | Owner, 2026-11-19        | Approval Window sampai 2026-12-03 23:59 WIB                                                                        |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Draft                | bagian G2       | —                        | Test-only; kontrak aplikasi tidak berubah                                                                          |
| 4 Build           | [phases/](phases/)                                                                     | Draft                | dalam window G3 | —                        | Delapan test baru dan sinkronisasi spec lama                                                                       |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Menunggu persetujuan | G5              | —                        | 2026-12-07: suite penuh 65/0/1 di `main`, 10 kegagalan lama lulus dan 3× ulang 54/54; 64 gap katalog tetap terbuka |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai          | G6              | —                        | Tidak ada PR/deploy dalam window                                                                                   |

## 1. Tujuan dan Pengguna

QA dan Owner memperoleh suite browser yang bisa mereproduksi regresi alur, izin, dan UI. Lihat [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

[AC1–AC4](product.md) mengatur traceability, PostgreSQL, responsif, dan bukti kegagalan.

## 3. Alur Lintas Peran

Owner/PO menyiapkan workspace dan Feature; Developer mengerjakan Subtask; QA mencatat hasil dan Bug; PO memutuskan rilis. Browser suite memakai akun peran yang dipersistenkan. Lihat [roles/](roles/) dan [breakdown.md](breakdown.md).

## 4. Data dan Relasi

[contracts.md](contracts.md) menautkan model dan factory yang sudah ada.

## 5. API dan Shared Contract

Tidak ada endpoint atau kontrak baru. Lihat [contracts.md](contracts.md).

## 6. Authorization

UI dan API sama-sama diuji; [authorization.md](authorization.md).

## 7. UI dan Interaction States

Tidak mengubah UI produk. Suite memeriksa layout dan state yang ada pada phone, tablet, desktop; lihat [product.md](product.md).

## 8. Pengujian dan Evidence

[testing.md](testing.md) memuat bukti dan gap; [coverage.md](coverage.md) memuat peta skenario.

## 9. Release dan Readiness

[release.md](release.md). Paket lokal tidak sama dengan keputusan rilis produk.

## 10. Traceability

Problem → AC → phase → spec Playwright → log/trace/screenshot Agy → verifikasi independen → laporan.
