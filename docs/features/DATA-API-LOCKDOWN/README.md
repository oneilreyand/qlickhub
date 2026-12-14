# DATA-API-LOCKDOWN — Feature Overview

**Status:** Active
**Owner:** reyand (Owner)
**Last reviewed:** 2026-12-13
**Applicable Policy IDs:** DOC-005, SDLC-001, DATA-006, DATA-007

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status      | Gerbang         | Disetujui oleh / tanggal   | Catatan                                             |
| ----------------- | -------------------------------------------------------------------------------------- | ----------- | --------------- | -------------------------- | --------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui   | G0              | Owner (reyand), 2026-12-13 | Jalur Penuh (migrasi, keamanan)                     |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui   | G1              | Owner (reyand), 2026-12-13 | ADR: [ADR 050](../../adr/README.md) (Accepted)      |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui   | G2              | Owner (reyand), 2026-12-13 | Tanpa perubahan UI                                  |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui   | G3              | Owner (reyand), 2026-12-13 | Jalur: Penuh (WRA 6/16, migrasi)                    |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui   | bagian G2       | Owner (reyand), 2026-12-13 | Tanpa contract API; matriks role Data API           |
| 4 Build           | [phases/](phases/)                                                                     | Draft       | dalam window G3 | —                          | P1 kandidat teruji ([PHASE-01](phases/PHASE-01.md)) |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft       | G5              | —                          | Verifier: menunggu                                  |
| 6 Release & Close | [release.md](release.md)                                                               | Belum mulai | G6              | —                          | Migrasi Production sebelum merge                    |

Status tahap: `Belum mulai`, `Draft`, `Menunggu persetujuan`, `Disetujui`, `Blocked`, `Selesai`.
(Ini terpisah dari **Status** kartu di atas, yang tetap `Draft` / `Active` / `Superseded` / `Archived`.)

## 1. Tujuan dan Pengguna

Data aplikasi hanya terbaca dan berubah lewat API qlickHub: role Data API Supabase (`anon`,
`authenticated`) tidak lagi punya hak atas tabel `public`, dan semua tabel menyalakan Row Level
Security. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

REQ-1 – REQ-3 dan AC-1.1, AC-2.1, AC-3.1 di [product.md](product.md).

## 3. Alur Lintas Peran

Tidak ada alur pengguna yang berubah. Owner menyetujui dan menjalankan migrasi Production sebelum
merge (gerbang migrasi Production); pengguna lain tidak melihat perubahan.

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); jangan menyalin field kontrak.

## 6. Authorization

Lihat [authorization.md](authorization.md).

## 7. UI dan Interaction States

Tidak ada perubahan UI.

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md).

## 10. Traceability

`Problem → Solution/ADR → Requirement → AC → Phase → Task BE/FE/QA → contract/code → Test Result →
Bug/retest → report → release decision`
