# QA-KPI-DATA — Tahap 4: Build Phase 03 — Rilis + gate Q3

**Status:** Menunggu persetujuan
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-6.1–AC-6.7, AC-7.1–AC-7.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, QA-012, RELEASE-005, AI-021

## 1. Approval Window

| Item                             | Isi                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| Task ID                          | Lihat [breakdown.md](../breakdown.md) KD-P3                                                 |
| Branch / baseline commit         | `feat/qa-kpi-data-p3` @ `main` terbaru saat mulai                                           |
| File/path yang diizinkan         | Sesuai kolom "File/path perkiraan" KD-P3 + dokumen Feature ini                              |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2, menunggu `owner-approved` dan merge Owner) |
| Pemeriksaan yang akan dijalankan | `npm run validate`, suite contracts, `apps/web` vitest, integrasi PostgreSQL, E2E terkait   |
| Risiko & recovery                | Lihat [breakdown.md](../breakdown.md) §3; revert PR + migrasi down                          |
| Masa berlaku                     | sampai PR dibuat                                                                            |

## 2. Catatan build

Belum mulai.
