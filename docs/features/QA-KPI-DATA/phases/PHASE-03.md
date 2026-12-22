# QA-KPI-DATA — Tahap 4: Build Phase 03 — Rilis + gate Q3

**Status:** Disetujui — dibangun di `feat/qa-kpi-data-p3`
**Breakdown:** [../breakdown.md](../breakdown.md)
**Baseline:** `origin/main` @ `d53d80a0` (pasca `KD-P2` `PR #274`)
**AC phase ini:** AC-6.1–AC-6.7, AC-7.1–AC-7.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AI-020, QA-012, RELEASE-005, AI-021, DATA-007, ADR-054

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

- **Migrasi:** `20261222000111-create-product-releases.cjs` (`releases` & `release_features` dengan `ENABLE ROW LEVEL SECURITY` per `DATA-007`; `bugs.product_release_id` nullable + FK komposit + CHECK `source = 'production'`; `bugs.release_id` `ADR-048` tidak berubah).
- **Backend:** modul `apps/api/src/modules/releases/` (9 endpoint REST), `computeReleaseGateOk` (`D-P3-1`: `null` sebelum rilis, `true` hanya `go && qaDecidedAt <= releasedAt`, selain itu `false`), dan `resolveProductionBugProductReleaseId` (`D-P3-2`: `0`→`null`, `1`→auto-fill, `>1`→`400`) pada `bugMutations.ts`.
- **MCP (`2` read tool baru, `0` write tool, `AI-021` utuh):** `list_releases` dan `get_release` pada `SHARED_READ_TOOLS` (Owner `118`, QA `102`, PO `91`, Dev `65`, `support`-only `8`).
- **Frontend Atomic UI:** `ReleaseForm`, `ReleaseDecisionPanel`, `ReleaseDetail`, `ReleasesPage`, `ReleaseDetailPage`, route `/releases` & `/workspaces/:workspaceId/releases/:releaseId` (`D-P3-3`), serta menu Sidebar `Rilis` (non-`support`).
