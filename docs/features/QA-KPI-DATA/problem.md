# QA-KPI-DATA — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner, 2026-12-17
**Applicable Policy IDs:** SDLC-001, QA-011, RELEASE-002

## 1. Masalah

KPI tim QA 2027 (1 lead + 7 member, 11 produk) dihitung di Google Sheets dari dokumen kerja per fitur dan
per rilis. Sebagian besar data kerja QA sudah ada di qlickHub (Test Case, hasil run, evidence, bug), tetapi
beberapa field yang dipakai rumus KPI belum ada, dan unit Go/No-Go berbeda: KPI menilai **satu rilis per
produk berisi banyak fitur**, qlickHub hanya punya keputusan rilis **per Feature**. Selama celah ini ada,
QA harus mengisi data yang sama dua kali dan KPI tidak bisa dihitung dari qlickHub.

## 2. Bukti masalah

| Bukti                                                                                         | Sumber                                                                                  | Level |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----- |
| Daftar field KPI dan rumus (Q1–Q4, M2, G1/M11)                                                | Brief Serah Terima Sistem KPI QA 2027 §3–§5 (Owner, 2026-12-17)                         | E1    |
| Field yang tidak ada: risiko kritis TC, scope bug, tanggal PRD, tanggal rilis, penyebab lolos | Perbandingan format KPI vs Qlickhub §1–§5 (Owner, 2026-12-17)                           | E1    |
| Severity `critical/high/medium/low`, bukan Critical/Major/Minor/Trivial                       | `packages/contracts/src/bug.ts` `BugSeveritySchema` (`main` @ `b317df2`)                | E1    |
| `TestCaseSchema` tanpa flag risiko                                                            | `packages/contracts/src/testManagement.ts` `TestCaseSchema`                             | E1    |
| Keputusan rilis per Feature, tanpa versi dan tanggal rilis                                    | `packages/contracts/src/releaseDecision.ts` `ReleaseDecisionSchema` (hanya `decidedAt`) | E1    |
| MCP QA tidak punya tool update TC/bug                                                         | `apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts`                                 | E1    |

## 3. Siapa yang terdampak

| Role              | Situasi                                                         | Seberapa sering | Dampak                                |
| ----------------- | --------------------------------------------------------------- | --------------- | ------------------------------------- |
| QA member         | Mengisi TC/bug di qlickHub lalu menyalin ke dokumen fitur Sheet | Harian          | Kerja ganda, data tidak sinkron       |
| QA lead           | Menyusun Go/No-Go per rilis produk dan mengecek bug produksi    | Per rilis       | Tidak bisa dari qlickHub              |
| Owner / manajemen | Membaca KPI tim                                                 | Bulanan         | KPI bergantung pada data yang diketik |

## 4. Bila tidak dikerjakan

KPI QA 2027 tetap di Sheets dengan "lem" IMPORTRANGE, Index, dan penjaga rumus (brief §6, §10); qlickHub
tidak bisa menjadi sumber data KPI.

## 5. Metrik sukses

| Metrik                                                                 | Baseline        | Target            | Cara mengukur                                      |
| ---------------------------------------------------------------------- | --------------- | ----------------- | -------------------------------------------------- |
| Field KPI tahap 1 yang tersedia di qlickHub (UI + API + MCP)           | 0 dari 7        | 7 dari 7          | AC [product.md](product.md) REQ-1–REQ-5 lulus      |
| Rilis produk yang punya Go/No-Go lengkap dan tanggal rilis di qlickHub | 0 (tidak bisa)  | Semua rilis pilot | `releases` dengan `released_at` di Workspace pilot |
| Bug baru QA tanpa scope                                                | tidak ada field | 0                 | `bugs.scope IS NULL` untuk bug QA baru             |

## 6. Batasan dan di luar scope

Perhitungan skor/level KPI, Scorecard, definisi KPI sebagai data, tab log (AI Utilization, Automation
Inventory, Quality Metrics, Competency & IDP, Daily Activity), sumber bug Monitoring/Panela, Sprint, target
SLA QA, dan impor data 2027 dari Sheets. **Agent tidak boleh menulis angka KPI** (aturan Owner).

## 7. Unknown

| Pertanyaan                                        | Mengapa penting                 | Siapa bisa menjawab | Status                           |
| ------------------------------------------------- | ------------------------------- | ------------------- | -------------------------------- |
| 1 produk KPI = 1 Workspace?                       | Pengelompokan rilis per produk  | Owner               | Diputuskan 2026-12-17: ya        |
| Perlu isi balik data rilis/bug sebelum fitur ini? | KPI periode sebelum rilis fitur | Owner (QA lead)     | Terbuka; di luar scope phase ini |
