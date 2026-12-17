# QA-KPI-DATA — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui — G2 Owner (reyand), 2026-12-17
**Gerbang:** G2 — disetujui oleh PO/Owner
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, SDLC-001, QA-011, QA-012, RELEASE-002, RELEASE-005, AI-001, AI-021

## 1. Tujuan dan pengguna

QA mengisi data kerja yang dibutuhkan KPI QA 2027 langsung di qlickHub (UI atau agent MCP), dan rilis
produk punya satu catatan Go/No-Go berisi banyak fitur. Nilai KPI tidak pernah diketik — hanya data kerja.
Metrik: [problem.md](problem.md) §5.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                                                                                                       | Role                | Bukti minimum    |
| ------ | -------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- | ---------------- |
| REQ-1  | Risiko kritis di Test Case | AC-1.1 | Given peran yang boleh membuat/mengubah TC, When `criticalRisk` diisi, Then tersimpan (default `false`) dan perubahan nilainya membuat versi TC baru seperti field lain                                                                                                                          | QA, PO, Owner/Admin | E3               |
|        |                            | AC-1.2 | Given daftar TC Feature, Then TC berisiko kritis bertanda "Risiko kritis" dan bisa difilter                                                                                                                                                                                                      | Semua yang membaca  | E2 + E4          |
| REQ-2  | Scope bug                  | AC-2.1 | Given QA/Owner/Admin membuat bug (`qa_test`, `production`, `user_ticket`, termasuk "Jadikan bug" dari tiket), When `scope` kosong, Then 400 tanpa data tersimpan; nilai `in_scope` / `out_of_scope`                                                                                              | QA, Owner/Admin     | E3               |
|        |                            | AC-2.2 | Given bug `dev_finding` (`needs_triage`), Then `scope` boleh kosong; When triase `accept`, Then `scope` wajib (400 bila kosong)                                                                                                                                                                  | Developer, QA       | E3               |
|        |                            | AC-2.3 | Given bug lama tanpa scope, Then tampil "Belum ditentukan"; QA/Owner/Admin bisa mengisinya; daftar bug bisa difilter scope                                                                                                                                                                       | QA, Owner/Admin     | E3 + E2          |
| REQ-3  | Label severity             | AC-3.1 | Given severity tersimpan `critical/high/medium/low`, Then UI, deskripsi tool MCP, dan ekspor menampilkan Critical/Major/Minor/Trivial; nilai DB, API dan snapshot readiness lama tidak berubah                                                                                                   | Semua               | E2 + E3 regresi  |
| REQ-4  | Tindak lanjut bug produksi | AC-4.1 | Given bug `production` atau `user_ticket`, When QA/Owner/Admin mengisi penyebab lolos (6 pilihan), catatan, TC tindak lanjut, dan jumlah user terdampak (bilangan ≥ 0), Then tersimpan dan tercatat di activity bug; untuk sumber lain field ini 400                                             | QA, Owner/Admin     | E3               |
|        |                            | AC-4.2 | Given penyebab `no_test_case` atau `test_case_inaccurate`, Then TC tindak lanjut wajib dan harus TC di Feature yang sama; penyebab `other` wajib catatan                                                                                                                                         | QA                  | E3               |
|        |                            | AC-4.3 | Given bug `production`/`user_ticket` tanpa penyebab lolos (atau TC wajib kosong), When retest akan membuatnya `verified`, Then 409 dengan pesan field yang kurang; bug `rejected` tidak terkena                                                                                                  | QA                  | E3               |
| REQ-5  | Tanggal PRD oleh QA        | AC-5.1 | Given QA yang boleh membaca Feature, When menekan "PRD diterima", Then server mencatat waktu saat itu dan pelaku; aksi kedua 409                                                                                                                                                                 | QA                  | E3               |
|        |                            | AC-5.2 | Given "PRD diterima" sudah ada, When QA menekan "PRD sudah direview", Then server mencatat waktu saat itu; sebelum diterima 409; aksi kedua 409                                                                                                                                                  | QA                  | E3               |
|        |                            | AC-5.3 | Given Owner/Admin, When mengoreksi salah satu tanggal dengan alasan wajib, Then tanggal ≤ sekarang dan review ≥ diterima; activity mencatat nilai lama, baru, alasan; peran lain 403                                                                                                             | Owner/Admin         | E3               |
| REQ-6  | Rilis per produk           | AC-6.1 | Given Owner/Admin/QA, When membuat Rilis dengan versi (unik per Workspace), environment, rencana tanggal, dan QA koordinator (anggota QA), Then Rilis `draft` tersimpan                                                                                                                          | Owner/Admin, QA     | E3               |
|        |                            | AC-6.2 | Given Rilis `draft`, When fitur ditambahkan, Then Feature harus punya keputusan rilis disetujui yang tidak dibatalkan di Workspace yang sama (400 bila tidak); fitur hanya bisa dilepas selama `draft`                                                                                           | Owner/Admin, QA     | E3               |
|        |                            | AC-6.3 | Given QA koordinator Rilis, When mencatat Go/No-Go (catatan wajib untuk No-Go), Then `qa_decided_at` = waktu server; Given PO/Owner/Admin, When menyetujui Rilis yang Go, Then persetujuan tercatat; urutan terbalik 409                                                                         | QA, PO              | E3               |
|        |                            | AC-6.4 | Given QA koordinator/Owner/Admin, When mencatat tanggal rilis aktual, Then tersimpan **walau Go/No-Go belum ada** (supaya rilis tanpa Go/No-Go tetap tercatat dan gate gagal)                                                                                                                    | QA, Owner/Admin     | E3               |
|        |                            | AC-6.5 | Given Rilis, Then `gateOk` dihitung server: `null` bila belum rilis; `true` hanya bila Go/No-Go dan waktunya ada dan waktu keputusan ≤ tanggal rilis; selain itu `false`. Nilai ini tidak diterima sebagai input mana pun                                                                        | Semua               | E3               |
|        |                            | AC-6.6 | Given bug `production` baru, When Feature bug ada di tepat satu Rilis yang sudah rilis, Then `productReleaseId` terisi otomatis; bila lebih dari satu, wajib dipilih (400); hari ke- dihitung dari tanggal rilis                                                                                 | QA, Owner/Admin     | E3               |
|        |                            | AC-6.7 | Given anggota Workspace, When membuka halaman Rilis, Then terlihat daftar Rilis, detail (fitur, status readiness per fitur, Go/No-Go, persetujuan, tanggal, gate) dan tab Bug produksi ≤ 30 hari dengan kontrol "belum ditindaklanjuti"                                                          | Semua               | E2 + E4          |
| REQ-7  | MCP dan pagar angka KPI    | AC-7.1 | Given agent MCP dengan akun QA, Then bisa: `criticalRisk` di `create_test_case`/`update_test_case`, `scope` di `create_bug`/`triage_bug`, `update_bug_kpi_fields`, `mark_prd_received`, `mark_prd_reviewed` (tanpa parameter tanggal), `list_releases`, `get_release`; semua tercatat `via: mcp` | QA (agent)          | E3               |
|        |                            | AC-7.2 | Given semua tool MCP, Then tidak ada input untuk angka KPI (skor, level, persentase, numerator/denominator, gate) maupun Go/No-Go, persetujuan PO, tanggal rilis, koreksi tanggal PRD; tes kontrak gagal bila field terlarang muncul                                                             | —                   | E2 (tes kontrak) |

## 3. User flow

```mermaid
flowchart TD
    A["QA: halaman Feature"] -->|PRD diterima| B["waktu server"]
    B -->|PRD sudah direview| C["waktu server"]
    A --> D["Tab QA: Test Case + Risiko kritis"]
    D --> E["Bug + Scope + Severity Critical/Major/Minor/Trivial"]
    E --> F["PO: keputusan rilis per Feature (ada)"]
    F --> G["/releases: Rilis v1.2 — tambah fitur"]
    G --> H["QA koordinator: Go/No-Go"] --> I["PO: setujui"] --> J["Catat tanggal rilis"]
    J --> K{{"Gate: keputusan ≤ tanggal rilis"}}
    J --> L["Bug produksi ≤30 hari → penyebab lolos, TC baru, user terdampak"]
```

| Langkah | Layar / route                  | Aksi user                                | Respons sistem                              | AC             |
| ------- | ------------------------------ | ---------------------------------------- | ------------------------------------------- | -------------- |
| 1       | Feature › kartu "PRD untuk QA" | QA klik PRD diterima / sudah direview    | Tanggal tampil + nama; tombol berikut aktif | AC-5.1, AC-5.2 |
| 2       | Feature › Test Case            | Centang "Risiko kritis"                  | Badge + filter                              | AC-1.1, AC-1.2 |
| 3       | Form bug / panel triase        | Pilih Scope                              | 400 bila kosong                             | AC-2.1, AC-2.2 |
| 4       | Bug produksi › "Tindak lanjut" | Isi penyebab, TC, user terdampak         | Tersimpan; kontrol bersih                   | AC-4.1–AC-4.3  |
| 5       | `/releases` › Buat Rilis       | Versi, environment, rencana, koordinator | Rilis Draft                                 | AC-6.1         |
| 6       | Detail Rilis › Fitur           | Tambah Feature                           | Hanya yang punya keputusan rilis disetujui  | AC-6.2         |
| 7       | Detail Rilis › Go/No-Go        | QA koordinator → PO → tanggal rilis      | Gate dihitung                               | AC-6.3–AC-6.5  |
| 8       | Detail Rilis › Bug produksi    | Lihat bug ≤ 30 hari                      | Hari ke-, kontrol belum ditindaklanjuti     | AC-6.6, AC-6.7 |

## 4. Wireframe per state

### Layar: Detail Rilis — route `/workspaces/:workspaceId/releases/:releaseId`

| State               | Wireframe / link                                                                    | Catatan           |
| ------------------- | ----------------------------------------------------------------------------------- | ----------------- |
| Default             | ASCII di bawah                                                                      |                   |
| Loading             | skeleton kartu + tabel                                                              |                   |
| Empty (tanpa fitur) | "Belum ada fitur. Tambahkan Feature yang sudah disetujui rilis."                    |                   |
| Error               | Alert + Coba lagi                                                                   |                   |
| Disabled            | tombol Go/No-Go hanya untuk QA koordinator; Setujui hanya PO/Owner/Admin setelah Go | alasan di tooltip |
| Permission-denied   | `AccessRestricted` bila bukan anggota Workspace                                     |                   |

```text
Desktop:
┌────────────────────────────────────────────────────────────────────────────┐
│ ← Rilis   Essensial v1.2.0   [Draft]   Staging → Production                 │
│ Rencana 2027-02-10 · Rilis aktual — · Koordinator QA: Dea                    │
│ Go/No-Go: —      Persetujuan PO: —      Gate: Belum rilis   [Catat Go/No-Go] │
├─ Fitur (3) ─────────────────────────────────────────────────── [+ Tambah] ──┤
│ Feature          PIC QA   Keputusan rilis   Readiness     Bug prod           │
│ Refund parsial   Dea      Disetujui 02-08   Siap          0                  │
├─ Bug produksi ≤30 hari ────────────────────────────────────────────────────┤
│ Hari ke-  Bug            Severity  Scope   Penyebab lolos    TC baru  Status │
│ 3         Nominal salah  Major     In      Tidak ada TC      TC-118   Open   │
│ Kontrol: belum ditindaklanjuti 0 · fixed belum lolos retest 0                │
└────────────────────────────────────────────────────────────────────────────┘
```

| Breakpoint | Perbedaan layout                                 |
| ---------- | ------------------------------------------------ |
| Phone      | Kartu ringkas di atas; fitur & bug sebagai kartu |
| Tablet     | Tabel bergulir horizontal di dalam kartu         |
| Desktop    | Tabel penuh                                      |

### Komponen Atomic

| Kebutuhan              | Komponen yang dipakai ulang                                      | Komponen baru? alasan                     |
| ---------------------- | ---------------------------------------------------------------- | ----------------------------------------- |
| Daftar & detail Rilis  | `Card`, `Badge`, `Tabs`, `Skeleton`, `Alert`, `AccessRestricted` | `ReleaseDetail` (organism) — entitas baru |
| Form Rilis / Go/No-Go  | `Modal`, `Input`, `Select`, `Textarea`                           | `ReleaseForm`, `ReleaseDecisionPanel`     |
| Tindak lanjut bug prod | `Select`, `Input`, `Textarea`                                    | `ProductionBugFollowUpPanel`              |
| Kartu PRD untuk QA     | `Card`, `Button`                                                 | `FeaturePrdQaCard`                        |
| Label severity         | `lib/utils/bugLabels.ts`                                         | tidak                                     |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

Perhitungan skor KPI, Scorecard, definisi KPI, tab log KPI, sumber bug Monitoring/Panela, Sprint, target
SLA QA, impor data dari Sheets, UAT/deploy/smoke (F4), pemantauan rilis (SIMPLE-UI P8b).

## 7. Unknown yang tersisa

| Pertanyaan                                                    | Memengaruhi AC | Status                                                                                |
| ------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------- |
| Jalur "Jadikan bug" dari tiket memakai `createBug` yang sama? | AC-2.1         | Ya — `ticketService.toBug` → `createBugRecord`; `TicketToBugSchema` + `scope` (KD-P1) |
| Isi balik Rilis/bug sebelum fitur ini dirilis                 | —              | Terbuka, di luar scope                                                                |
