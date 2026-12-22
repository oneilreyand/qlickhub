# QA-KPI-DATA — Tahap 3: Breakdown (Phase → Task BE · FE · MCP · QA)

**Status:** Disetujui — G3 Owner (reyand), 2026-12-17 (Approval Window KD-P1)
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, AI-020, SDLC-001, QA-012, RELEASE-005, AI-021

## Aturan pemecahan

Satu phase = satu PR yang bisa di-merge sendiri (keputusan Owner 2026-12-17); WRA ≤ 8/16; BE, FE, dan MCP
dipisah per task; satu migrasi per phase. Jalur: Penuh (migrasi + ADR-054 + policy). Setiap PR Tier 2:
label `owner-approved` dan migrasi Production dijalankan Owner sebelum merge.

## 1. Peta phase

```mermaid
flowchart LR
  P0["KD-P0 Dokumen + ADR-054"] --> P1["KD-P1 Risiko kritis, scope, severity"] --> P2["KD-P2 Bug produksi + tanggal PRD"] --> P3["KD-P3 Rilis + gate Q3"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)                          | AC                             | WRA  | Bergantung pada         | Status          |
| ----- | -------------------------------------------------------------- | ------------------------------ | ---- | ----------------------- | --------------- |
| KD-P0 | Dokumen Feature, ADR-054, policy                               | —                              | 3/16 | G0/G1                   | Merge #215      |
| KD-P1 | TC bertanda risiko kritis; bug punya scope; label severity KPI | AC-1.x, AC-2.x, AC-3.1, AC-7.x | 7/16 | G2/G3, ADR-054 Accepted | Kandidat teruji |
| KD-P2 | Bug produksi bisa ditindaklanjuti; tanggal PRD tercatat        | AC-4.x, AC-5.x, AC-7.x         | 7/16 | KD-P1                   | E2 + E3 lulus (PR Tier 2) |
| KD-P3 | Rilis per produk dengan Go/No-Go dan gate Q3                   | AC-6.x, AC-7.x                 | 8/16 | KD-P2                   | Belum mulai     |

## 2. Task per phase

### Phase KD-P1 — Risiko kritis, scope, severity

| Task ID  | Layer | Pekerjaan                                                                                             | File/path perkiraan                                                    | AC                     | Bukti selesai                         | Assignee |
| -------- | ----- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------- | ------------------------------------- | -------- |
| P1-BE-1  | BE    | Migrasi `critical_risk`, `scope`; contracts; service TC (versi) dan bug                               | `db/migrations/`, `modules/testManagement/`, `modules/bugs/`           | AC-1.1, AC-2.x         | Migrate up/down/up + integration (E3) | Claude   |
| P1-BE-2  | BE    | Cek jalur "Jadikan bug" dari tiket; tambah `scope`                                                    | `modules/tickets/`                                                     | AC-2.1                 | Integration (E3)                      | Claude   |
| P1-FE-1  | FE    | Checkbox + badge + filter Risiko kritis; Scope di form bug/triase; label severity                     | `features/testManagement/`, `features/bugs/`, `lib/utils/bugLabels.ts` | AC-1.2, AC-2.3, AC-3.1 | Vitest + E2E (E2/E4)                  | Claude   |
| P1-MCP-1 | MCP   | `create_test_case`/`create_bug`/`triage_bug` ikut schema; `update_test_case` baru; tes pagar `AI-021` | `modules/mcp/`, `contracts/src/mcpWrite.ts`                            | AC-7.1, AC-7.2         | Unit + integration MCP (E3)           | Claude   |

### Phase KD-P2 — Bug produksi + tanggal PRD

| Task ID  | Layer | Pekerjaan                                                                     | File/path perkiraan                     | AC             | Bukti selesai          | Assignee |
| -------- | ----- | ----------------------------------------------------------------------------- | --------------------------------------- | -------------- | ---------------------- | -------- |
| P2-BE-1  | BE    | Migrasi field bug produksi + CHECK; endpoint follow-up; tolak `verified`      | `modules/bugs/`                         | AC-4.x         | Integration (E3)       | Claude   |
| P2-BE-2  | BE    | Tabel `feature_prd_qa_milestones`, aksi received/reviewed, koreksi + activity | `modules/featureSpecs/` atau modul baru | AC-5.x         | Integration (E3)       | Claude   |
| P2-FE-1  | FE    | Panel "Tindak lanjut bug produksi"; kartu "PRD untuk QA"                      | `features/bugs/`, halaman Feature       | AC-4.1, AC-5.x | Vitest + E2E (E2/E4)   | Claude   |
| P2-MCP-1 | MCP   | `update_bug_kpi_fields`, `mark_prd_received`, `mark_prd_reviewed`             | `modules/mcp/`                          | AC-7.x         | Unit + integration MCP | Claude   |

### Phase KD-P3 — Rilis + gate Q3

| Task ID  | Layer | Pekerjaan                                                                                           | File/path perkiraan                             | AC             | Bukti selesai                  | Assignee |
| -------- | ----- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------- | ------------------------------ | -------- |
| P3-BE-1  | BE    | Migrasi `releases`, `release_features`, `bugs.product_release_id`; modul `releases`; gate terhitung | `modules/releases/`, `contracts/src/release.ts` | AC-6.1–AC-6.6  | Integration (E3)               | Claude   |
| P3-FE-1  | FE    | Halaman daftar + detail Rilis, form, Go/No-Go, tab Bug produksi                                     | `pages/ReleasesPage.tsx`, organism baru         | AC-6.7         | Vitest + E2E (E2/E4)           | Claude   |
| P3-MCP-1 | MCP   | `list_releases`, `get_release` (read)                                                               | `modules/mcp/`                                  | AC-7.1, AC-7.2 | Unit + integration MCP         | Claude   |
| P3-QA-1  | QA    | Regresi gate readiness per Feature + alur keputusan rilis lama                                      | —                                               | —              | Suite `releaseDecisions` hijau | Claude   |

## 3. Risiko lintas phase

| Risiko                                                        | Phase | Mitigasi / rollback                                                           |
| ------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------- |
| Scope wajib memecah alur pembuatan bug lain (tiket, E2E lama) | KD-P1 | Inspeksi semua pemanggil `createBug`; suite bug + tiket + E2E                 |
| Penolakan `verified` memblok retest bug produksi lama         | KD-P2 | Hanya bug produksi; pesan jelas; regresi retest                               |
| Rilis tumpang tindih dengan F4 / SIMPLE-UI P8b                | KD-P3 | README menautkan; F4 membangun di atas `releases` (D8)                        |
| Agent menulis data yang memengaruhi KPI (mis. tanggal)        | Semua | Tanggal dicatat server; Go/No-Go & tanggal rilis tanpa tool MCP; tes `AI-021` |

## 4. Stop condition yang sudah terlihat

| Phase    | Stop condition                    | Kapan akan diminta  |
| -------- | --------------------------------- | ------------------- |
| KD-P1    | G2/G3 dan ADR-054 belum disetujui | Sebelum mulai KD-P1 |
| KD-P1–P3 | Migrasi Production (Tier 2)       | Saat PR tiap phase  |
