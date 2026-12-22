# QA-KPI-DATA — Tahap 4: Build Phase 01 — Risiko kritis, scope, severity

**Status:** Masuk `main` lewat PR #217 (`f2a06baa`). [Pemeriksaan Production 2026-12-19](../../../reports/QLICKHUB_MCP_P13B_BRIEF_DOCS_TRACE_2026-12-19.md) mencatat migrasi `20261217000109` sudah diterapkan.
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

Branch `feat/qa-kpi-data-p1` dari `main` @ `4309e892` (setelah #215, #216).

| Area      | Perubahan                                                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migrasi   | `20261217000109-add-qa-kpi-scope-and-critical-risk`: `test_cases.critical_risk` (default `false`), `bugs.scope` + `ck_bugs_scope`, indeks parsial risiko kritis. Up → down → up bersih di PostgreSQL 16 lokal.                                                   |
| Contracts | `TestCaseSchema`/`Create`/`Update` + `criticalRisk`; `ListTestCasesQuerySchema.criticalRisk`; `BugScopeSchema`, `BugScopeFilterSchema` (`unset`), `BUG_SEVERITY_KPI_LABELS`; `TriageBugSchema` accept + `scope`; `TicketToBugSchema` + `scope`.                  |
| API       | `createBugRecord` menolak bug QA/Owner/Admin tanpa scope (temuan Developer tetap tanpa scope); triase `accept` menyimpan scope; `PATCH` bug mengubah scope (aktivitas `scope`/`previousScope`); filter `scope` di daftar bug dan Bug Hub.                        |
| MCP       | `create_test_case` + `criticalRisk`; `create_bug`/`triage_bug` + `scope`; tool baru `update_test_case` (QA); deskripsi severity memuat nama KPI. AC-7.2: `findAgentForbiddenInputFields` + tes registry semua tool read/write.                                   |
| Web       | Label severity Critical/Major/Minor/Trivial; `BugScopeSelect` (tanpa default) di panel triase, follow-up hasil gagal, "Jadikan bug"; Scope di detail bug (QA/Owner/Admin bisa mengubah) dan Bug Hub (kolom + filter); checkbox, badge, dan filter Risiko kritis. |

Ditemukan saat build: tool MCP grooming/publish di `mcpServerFactory.ts` (P1–P6) tidak ikut tes registry AI-021 karena didaftarkan langsung; isinya tidak memuat field KPI (dicek manual), dan pagar AI-021 diperluas ke sana di KD-P2.
