# QA-KPI-DATA — Tahap 4: Build Phase 01 — Risiko kritis, scope, severity

**Status:** Menunggu persetujuan
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1–AC-1.2, AC-2.1–AC-2.3, AC-3.1, AC-7.1–AC-7.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, QA-012, RELEASE-005, AI-021

## 1. Approval Window

| Item                             | Isi                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| Task ID                          | Lihat [breakdown.md](../breakdown.md) KD-P1                                                 |
| Branch / baseline commit         | `feat/qa-kpi-data-p1` @ `main` terbaru saat mulai                                           |
| File/path yang diizinkan         | Sesuai kolom "File/path perkiraan" KD-P1 + dokumen Feature ini                              |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2, menunggu `owner-approved` dan merge Owner) |
| Pemeriksaan yang akan dijalankan | `npm run validate`, suite contracts, `apps/web` vitest, integrasi PostgreSQL, E2E terkait   |
| Risiko & recovery                | Lihat [breakdown.md](../breakdown.md) §3; revert PR + migrasi down                          |
| Masa berlaku                     | sampai PR dibuat                                                                            |

## 2. Catatan build

Belum mulai.
