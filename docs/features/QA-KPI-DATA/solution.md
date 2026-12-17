# QA-KPI-DATA — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner, 2026-12-17
**Problem:** [problem.md](problem.md)
**ADR:** [ADR-054](../../adr/ADR-054-QA-KPI-DATA-AND-PRODUCT-RELEASES.md) (Proposed)
**Applicable Policy IDs:** AI-001, AI-006, SDLC-001, QA-011, RELEASE-002, DOC-002

## 1. Kondisi sekarang

Test Case berversi, hasil run dengan evidence terkunci, bug dengan sumber dan triase (ADR-048), keputusan
rilis per Feature (`release_decisions`), dan bug produksi menaut `release_id` ke keputusan rilis itu. Tool
MCP QA `create_test_case`, `create_bug`, `triage_bug` memakai schema kontrak yang sama (`.strict()`).

## 2. Opsi

|                   | Opsi A: tambah field + entitas Rilis (dipilih)                                                                | Opsi B: KPI dihitung per Feature, tanpa entitas Rilis      | Opsi 0: tetap di Sheets |
| ----------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------- |
| Ringkasan         | Field TC/bug/PRD (tahap 1) + `releases` & `release_features` per Workspace (tahap 2); gate Q3 dihitung server | Field tahap 1 saja; Go/No-Go = keputusan rilis per Feature | —                       |
| Pro               | Sesuai unit KPI (rilis per produk); tanggal rilis satu sumber                                                 | Lebih kecil                                                | —                       |
| Kontra            | Entitas baru; tumpang tindih dengan F4 dan SIMPLE-UI P8b                                                      | Q1/Q3/Q4 tidak sama dengan definisi KPI                    | Kerja ganda tetap       |
| Data / migrasi    | Aditif; 3 migrasi                                                                                             | Aditif; 2 migrasi                                          | —                       |
| Authorization     | Field baru mengikuti peran QA yang ada; Go/No-Go oleh QA koordinator, persetujuan oleh PO                     | Sama tanpa Rilis                                           | —                       |
| Estimasi WRA      | 7/16, 7/16, 8/16 (3 phase)                                                                                    | 7/16 × 2                                                   | —                       |
| Risiko & rollback | Revert PR + migrasi down; kolom baru nullable/default                                                         | Sama                                                       | —                       |

## 3. Keputusan rinci (D1–D9)

| ID  | Keputusan (dipilih)                                                                                                                                                                    | Ditolak                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| D1  | Severity: nilai DB tetap; label `critical → Critical`, `high → Major`, `medium → Minor`, `low → Trivial` di UI, MCP, ekspor. Snapshot readiness lama tetap terbaca.                    | Ganti enum + migrasi data              |
| D2  | Produk = Workspace (1 produk KPI = 1 Workspace).                                                                                                                                       | Tabel `products` baru                  |
| D3  | Scope wajib untuk bug baru dari QA/Owner/Admin dan saat triase `accept`; bug lama `null` = "Belum ditentukan".                                                                         | Default `in_scope`                     |
| D4  | Field bug produksi opsional saat dibuat, **wajib sebelum bug `verified`**.                                                                                                             | Tidak pernah wajib                     |
| D5  | Tanggal PRD lewat aksi "PRD diterima" / "PRD sudah direview"; server mencatat waktu saat itu. Koreksi hanya Owner/Admin di UI dengan alasan, tercatat. MCP tidak bisa memilih tanggal. | Tanggal bebas                          |
| D6  | MCP: `update_test_case` + `update_bug_kpi_fields` (permukaan sempit) + aksi PRD + read Rilis.                                                                                          | Satu `update_bug` umum                 |
| D7  | Tanggal rilis hanya di `releases.released_at` (tahap 2), bukan field di Feature/keputusan rilis.                                                                                       | Field sementara di `release_decisions` |
| D8  | Rilis dibuat sekarang; F4 (UAT/deploy/smoke) nanti membangun di atas entitas ini.                                                                                                      | Tahan sampai K5–K7                     |
| D9  | Owner/Admin/QA membuat Rilis; keputusan QA oleh QA koordinator Rilis; persetujuan oleh PO (atau Owner/Admin).                                                                          | Hanya Owner/Admin                      |

## 4. Rekomendasi

Opsi A, dipecah KD-P1 (risiko kritis TC, scope bug, label severity), KD-P2 (field bug produksi, tanggal
PRD), KD-P3 (Rilis + gate Q3).

## 5. Dampak policy

ADR-054 (Proposed): entitas Rilis, aturan wajib field bug produksi, tanggal PRD dicatat server, dan
**agent tidak menulis angka KPI** (policy baru `AI-021`). Policy baru `QA-012` (field KPI) dan
`RELEASE-005` (Rilis per Workspace dan gate). `AI-001`/ADR-052 tetap: Go/No-Go, persetujuan PO dan
tanggal rilis tidak lewat MCP.

## 6. Keputusan

**Dipilih:** Opsi A dengan D1–D9 sesuai rekomendasi — oleh reyand (Owner), 2026-12-17, chat
"Pakai semua rekomendasi", "1 produk = 1 Workspace", "Satu PR per fase".
**Ditolak:** Opsi B (Q1/Q3/Q4 tidak sesuai definisi KPI); Opsi 0 (kerja ganda tetap).
