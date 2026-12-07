# BUG-SOURCES — Tahap 2: PRD (Product Requirements)

**Status:** Menunggu persetujuan
**Gerbang:** G2 — disetujui oleh PO
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, SDLC-001, AUTH-013, DATA-005

## 1. Tujuan dan pengguna

Setiap bug punya asal yang jelas (temuan Developer, uji QA, production, tiket user). Developer bisa
mencatat temuannya sendiri, QA menyaringnya lewat triase sebelum masuk antrean perbaikan, dan
Owner/Admin/QA melihat semua bug lintas sumber di satu daftar. Metrik: [problem.md](problem.md) §5.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement               | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                                                                                       | Role            | Bukti minimum (E-level)          |
| ------ | ------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------- |
| REQ-1  | Asal bug                  | AC-1.1 | Given bug dibuat lewat API mana pun, When tersimpan, Then `source` terisi (`qa_test` default untuk alur QA lama, `dev_finding`, `production`, `user_ticket`) dan bug lama dimigrasi menjadi `qa_test` (staging) atau `production`                                                | Semua           | E3 — migrasi + read-back         |
|        |                           | AC-1.2 | Given bug `production`, When dicatat, Then `release_id` boleh diisi dengan keputusan rilis approved yang tidak dibatalkan pada Feature yang sama; selain itu 400                                                                                                                 | QA, Owner/Admin | E3 — integration 201/400         |
|        |                           | AC-1.3 | Given environment, Then nilainya `development`, `staging`, atau `production`                                                                                                                                                                                                     | Semua           | E3                               |
| REQ-2  | Developer mencatat temuan | AC-2.1 | Given Developer yang boleh membaca Feature (`AUTH-013`), When mencatat bug, Then bug tersimpan dengan `source = dev_finding`, `status = needs_triage`, Requirement dan assignee boleh kosong                                                                                     | Developer       | E3 — integration 201 + read-back |
|        |                           | AC-2.2 | Given Developer, When mencoba `source` lain, status selain `needs_triage`, atau Feature yang tidak boleh ia baca, Then 403 tanpa data tersimpan                                                                                                                                  | Developer       | E3 — integration 403             |
|        |                           | AC-2.3 | Given bug `needs_triage`, Then bug tidak muncul di antrean perbaikan Developer (`queue=assigned_work`) maupun retest QA                                                                                                                                                          | Developer, QA   | E3                               |
| REQ-3  | Triase                    | AC-3.1 | Given QA/Owner/Admin di Workspace itu, When menerima bug triase, Then wajib mengisi severity final, assignee Developer dan Requirement (wajib untuk `dev_finding` dan `qa_test`, opsional untuk `production`/`user_ticket`), status menjadi `open`, dan activity mencatat triase | QA, Owner/Admin | E3                               |
|        |                           | AC-3.2 | Given triase, When menandai duplikat (memilih bug lain di Feature yang sama) atau "bukan bug" (alasan wajib), Then status `rejected` dengan `triage_outcome`; bug `rejected` tidak dihitung di gate `unverified_bugs`                                                            | QA, Owner/Admin | E3 — integration + regresi gate  |
|        |                           | AC-3.3 | Given Developer atau PO, When mencoba triase, Then 403                                                                                                                                                                                                                           | Developer, PO   | E3                               |
|        |                           | AC-3.4 | Given bug `needs_triage` pada Feature, Then gate readiness `unverified_bugs` tetap menahan rilis sampai bug ditriase                                                                                                                                                             | QA, PO          | E3 — regresi gate                |
| REQ-4  | Bug Hub lintas sumber     | AC-4.1 | Given anggota Workspace, When membuka `/bugs`, Then terlihat bug yang boleh ia baca (`AUTH-013`) dengan sumber, severity, status, Feature, assignee, umur; filter sumber/status/severity/environment/Feature; default "Perlu triase" untuk QA/Owner/Admin                        | Semua           | E3 + E4                          |
|        |                           | AC-4.2 | Given Developer, When mencatat bug dari Bug Hub atau dari halaman Subtask, Then form hanya meminta Feature (default Feature Subtask), judul, langkah reproduksi, environment dan perkiraan severity                                                                              | Developer       | E2 + E4                          |

## 3. User flow

```mermaid
flowchart TD
    A["Developer: Subtask atau /bugs"] -->|Catat temuan| B{"Backend: AUTH-013 + source dev_finding"}
    B -->|ok| C["Bug: Perlu triase"]
    B -->|403| D["State: permission-denied"]
    C --> E["QA: /bugs tab Perlu triase"]
    E -->|Terima: severity, assignee, Requirement| F["Bug: open → alur perbaikan lama"]
    E -->|Duplikat / bukan bug| G["Bug: ditolak + alasan"]
    F --> H["Dev resolve → QA retest → verified"]
```

| Langkah | Layar / route                     | Aksi user                     | Respons sistem                            | AC terkait     |
| ------- | --------------------------------- | ----------------------------- | ----------------------------------------- | -------------- |
| 1       | `/work/subtasks/:id` atau `/bugs` | Developer klik "Catat bug"    | Form ringkas; Feature terisi dari Subtask | AC-2.1, AC-4.2 |
| 2       | Form                              | Kirim                         | 201, chip "Perlu triase"; atau 403        | AC-2.1, AC-2.2 |
| 3       | `/bugs?tab=triage`                | QA membuka antrean            | Daftar `needs_triage`, terlama dulu       | AC-4.1         |
| 4       | Panel triase                      | Terima / Duplikat / Bukan bug | Status `open` atau `rejected`; activity   | AC-3.1, AC-3.2 |
| 5       | `/work/bugs/:id`                  | Alur lama                     | Tidak berubah                             | —              |

## 4. Wireframe per state

### Layar: Bug Hub — route `/bugs`

| State                 | Wireframe / link                                     | Catatan                  |
| --------------------- | ---------------------------------------------------- | ------------------------ |
| Default (berisi data) | ASCII di bawah                                       | tab Perlu triase / Semua |
| Loading               | skeleton tabel                                       |                          |
| Empty                 | "Tidak ada bug yang perlu triase" + tombol Catat bug |                          |
| Error                 | Alert + Coba lagi                                    |                          |
| Disabled              | tombol Triase tidak tampil untuk Developer/PO        | alasan di tooltip        |
| Permission-denied     | `AccessRestricted` bila bukan anggota Workspace      |                          |

```text
Desktop:
┌───────────────────────────────────────────────────────────────────────┐
│ Bug & Tiket                                        [+ Catat bug]       │
│ [Perlu triase (3)] [Semua (41)]   Sumber ▾ Status ▾ Severity ▾  Cari   │
├───────────────────────────────────────────────────────────────────────┤
│ Judul               Sumber        Severity  Feature     Umur  Aksi     │
│ Nominal refund ...  Temuan Dev    (High?)   Refund      2 h   [Triase] │
│ Login gagal ...     Production    Critical  Login       5 j   [Triase] │
└───────────────────────────────────────────────────────────────────────┘
Panel Triase: severity final · assignee Developer · Requirement · [Terima] [Duplikat] [Bukan bug]
```

| Breakpoint | Perbedaan layout                                         |
| ---------- | -------------------------------------------------------- |
| Phone      | Kartu per bug; filter di sheet; panel triase layar penuh |
| Tablet     | Tabel bergulir horizontal di dalam kartu                 |
| Desktop    | Tabel penuh + panel triase di samping                    |

### Komponen Atomic

| Kebutuhan       | Komponen yang dipakai ulang (`apps/web/src/components/ui`)                  | Komponen baru? alasan                                          |
| --------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Daftar + filter | `Tabs`, `Select`, `Input`, `Badge`, `Skeleton`, `Alert`, `AccessRestricted` | `BugHubTable` (organism) — belum ada daftar bug lintas Feature |
| Form catat bug  | `Modal`, `Input`, `Textarea`, `Select`                                      | `ReportBugModal` — form ringkas Developer                      |
| Panel triase    | `Modal`/drawer yang ada, `Select`                                           | `BugTriagePanel`                                               |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Tiket user, role `support`, "Jadikan bug" dari tiket: [USER-TICKETS](../USER-TICKETS/README.md).
- SLA, integrasi, laporan bug per sumber: TICKET-SLA, TICKET-INTEGRATION, BUG-REPORTS.
- Perubahan alur resolusi, retest dan verifikasi yang sudah ada.
- Halaman pemantauan rilis (SIMPLE-UI P8b; membaca `source`/`release_id` dari sini).

## 7. Unknown yang tersisa

| Pertanyaan                                                                                                                                                                                      | Memengaruhi AC | Status                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------- |
| Rujukan `release_id`. Rekomendasi: `release_decisions.id` (approved, tidak dibatalkan, Feature sama) karena entitas rilis SIMPLE-UI P7a belum ada; kolom bisa dipetakan ulang saat P7a dibangun | AC-1.2         | Open — diputuskan di G2                     |
| Bug `production` lama tanpa Requirement: tidak ada (kolom masih wajib sampai migrasi)                                                                                                           | AC-1.1         | Diputuskan — migrasi hanya mengisi `source` |
