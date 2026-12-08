# USER-TICKETS — Tahap 2: PRD (Product Requirements)

**Status:** Menunggu persetujuan
**Gerbang:** G2 — disetujui oleh PO
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, SDLC-001, AUTH-013, DATA-005

## 1. Tujuan dan pengguna

CS/Support, QA, dan Owner/Admin mencatat keluhan user sebagai tiket dengan jam masuk dan severity,
menjadikannya bug (atau menggabungkan ke bug yang ada), dan melihat status tiket sampai perbaikan
terverifikasi di production. Metrik: [problem.md](problem.md) §5.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement             | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                                                                                                               | Role                     | Bukti minimum (E-level)          |
| ------ | ----------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------- |
| REQ-1  | Role `support`          | AC-1.1 | Given Owner/Admin, When mengundang atau mengubah peran, Then `support` tersedia; anggota `support` hanya bisa membuka tiket Workspace itu dan mendapat 403 di Task, Feature, bug, test, dan rilis                                                                                                        | Owner/Admin, Support     | E3 — matriks 403 per modul       |
| REQ-2  | Catat tiket             | AC-2.1 | Given Support/QA/Owner/Admin, When mencatat tiket (judul, uraian, severity perkiraan, kanal, waktu diterima, nama pelapor, ID pelanggan opsional), Then tiket tersimpan berstatus `new` dengan nomor urut per Workspace                                                                                  | Support, QA, Owner/Admin | E3 — integration 201 + read-back |
|        |                         | AC-2.2 | Given Developer atau PO, When mencatat tiket, Then 403                                                                                                                                                                                                                                                   | Developer, PO            | E3                               |
| REQ-3  | Daftar dan detail tiket | AC-3.1 | Given pembaca tiket, When membuka `/tickets`, Then terlihat tiket dengan status, severity, kanal, umur, bug tertaut; filter status/severity/kanal; default "Terbuka"                                                                                                                                     | Support, QA, Owner/Admin | E3 + E4                          |
|        |                         | AC-3.2 | Given Developer atau PO yang boleh membaca bug tertaut (`AUTH-013`), When membuka bug, Then terlihat ringkasan tiket (judul, uraian, kanal, jumlah tiket) tanpa nama/kontak/ID pelanggan                                                                                                                 | Developer, PO            | E3 — test redaksi                |
| REQ-4  | Status tiket            | AC-4.1 | Given tiket, Then status hanya berpindah `new` → `in_review` → `waiting_on_user` ↔ `in_review` → `in_progress` → `resolved`, atau ke `closed` dengan alasan dari status mana pun selain `resolved`; setiap perubahan tercatat di `ticket_events` (append-only)                                           | Support, QA, Owner/Admin | E3                               |
|        |                         | AC-4.2 | Given tiket tertaut bug, When bug `verified` dan bug punya `release_id`, Then tiket bisa ditandai `resolved` (definisi selesai D6); tanpa itu tombol Selesai disabled dengan alasan                                                                                                                      | QA, Owner/Admin          | E3                               |
| REQ-5  | Jadikan bug / gabung    | AC-5.1 | Given QA/Owner/Admin, When "Jadikan bug" (Feature dipilih atau Feature penampung "Perbaikan production" dibuat otomatis per Workspace, Requirement opsional, severity, assignee), Then bug `source = user_ticket` berstatus `open` dibuat, tiket `in_progress`, dan tautan tiket ↔ bug terlihat dua arah | QA, Owner/Admin          | E3 + E4                          |
|        |                         | AC-5.2 | Given tiket lain untuk masalah yang sama, When "Gabung ke bug", Then tiket menaut ke bug yang ada tanpa bug baru; jumlah tiket per bug terlihat                                                                                                                                                          | QA, Owner/Admin          | E3                               |
|        |                         | AC-5.3 | Given Support, When mencoba "Jadikan bug" atau "Gabung", Then 403                                                                                                                                                                                                                                        | Support                  | E3                               |
| REQ-6  | Catatan balasan         | AC-6.1 | Given pembaca tiket, When menambah catatan (internal atau "balasan ke user" yang disalin manual), Then tersimpan append-only dengan penulis dan waktu; tidak bisa diubah atau dihapus                                                                                                                    | Support, QA, Owner/Admin | E3                               |

## 3. User flow

```mermaid
flowchart TD
    A["Support: /tickets → Catat tiket"] --> B{"Backend: role support/qa/owner/admin"}
    B -->|ok| C["Tiket new"]
    B -->|403| D["permission-denied"]
    C --> E["QA: tinjau tiket"]
    E -->|butuh info| W["waiting_on_user"] --> E
    E -->|Jadikan bug| F["Bug user_ticket open → alur perbaikan"]
    E -->|Gabung ke bug| F
    E -->|Tutup + alasan| X["closed"]
    F --> G["Bug verified + rilis"] --> H["Tiket resolved; balasan ke user"]
```

| Langkah | Layar / route      | Aksi user                                  | Respons sistem                        | AC terkait     |
| ------- | ------------------ | ------------------------------------------ | ------------------------------------- | -------------- |
| 1       | `/tickets`         | Support klik "Catat tiket"                 | Form; waktu diterima default sekarang | AC-2.1         |
| 2       | `/tickets/:number` | QA ubah status ke Ditinjau / Menunggu user | Event tercatat                        | AC-4.1         |
| 3       | `/tickets/:number` | QA "Jadikan bug" atau "Gabung ke bug"      | Bug dibuat/ditaut; tiket Dikerjakan   | AC-5.1, AC-5.2 |
| 4       | `/work/bugs/:id`   | Developer membuka bug                      | Ringkasan tiket tanpa data pelapor    | AC-3.2         |
| 5       | `/tickets/:number` | QA "Selesai" setelah bug verified + rilis  | Tiket resolved                        | AC-4.2         |

## 4. Wireframe per state

### Layar: Daftar tiket — route `/tickets`

| State                 | Wireframe / link                            | Catatan             |
| --------------------- | ------------------------------------------- | ------------------- |
| Default (berisi data) | ASCII di bawah                              | tab Terbuka / Semua |
| Loading               | skeleton tabel                              |                     |
| Empty                 | "Belum ada tiket" + Catat tiket             |                     |
| Error                 | Alert + Coba lagi                           |                     |
| Disabled              | aksi Jadikan bug tidak tampil untuk Support |                     |
| Permission-denied     | `AccessRestricted` untuk Developer/PO       |                     |

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Tiket user                                          [+ Catat tiket]     │
│ [Terbuka (6)] [Semua (40)]     Status ▾  Severity ▾  Kanal ▾   Cari     │
├────────────────────────────────────────────────────────────────────────┤
│ #  Judul              Kanal     Severity  Status        Bug     Umur    │
│ 41 Saldo tidak muncul WhatsApp  High      Ditinjau      —       3 j     │
│ 40 Refund belum masuk Email     Critical  Dikerjakan    BUG-112 1 h     │
└────────────────────────────────────────────────────────────────────────┘
Detail: uraian · pelapor (nama, kanal, ID pelanggan) · riwayat · [Jadikan bug] [Gabung] [Tutup]
```

| Breakpoint | Perbedaan layout                                   |
| ---------- | -------------------------------------------------- |
| Phone      | Kartu per tiket; detail layar penuh; aksi di bawah |
| Tablet     | Tabel bergulir di dalam kartu                      |
| Desktop    | Tabel + detail di halaman sendiri                  |

### Komponen Atomic

| Kebutuhan            | Komponen yang dipakai ulang (`apps/web/src/components/ui`)                  | Komponen baru? alasan        |
| -------------------- | --------------------------------------------------------------------------- | ---------------------------- |
| Daftar + filter      | `Tabs`, `Select`, `Input`, `Badge`, `Skeleton`, `Alert`, `AccessRestricted` | `TicketTable` — entitas baru |
| Form catat tiket     | `Modal`, `Input`, `Textarea`, `Select`                                      | `CreateTicketModal`          |
| Jadikan bug / gabung | `Modal`, `Select`                                                           | `TicketToBugModal`           |
| Riwayat              | pola activity bug yang ada                                                  | `TicketTimeline`             |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Target dan jam SLA, status Berisiko/Lewat SLA, eskalasi (TICKET-SLA, menunggu U1).
- Tiket dari sistem lain lewat API/webhook (TICKET-INTEGRATION, menunggu U2).
- Portal publik dan pesan langsung ke user; balasan disalin manual oleh Support.

## 7. Unknown yang tersisa

| Pertanyaan                                                                                                                                               | Memengaruhi AC | Status                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------- |
| Menyimpan kontak pelapor (email/telepon) menurut kebijakan privasi perusahaan (U3). Rekomendasi: TK-P1 tanpa kolom kontak; ditambah setelah dikonfirmasi | AC-2.1         | Open                                        |
| Nama kanal yang dipakai (WhatsApp, email, telepon, aplikasi, lainnya)                                                                                    | AC-2.1         | Open — rekomendasi daftar tetap + "Lainnya" |
