# ROLE-REPORTS — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh PO
**Disetujui:** Owner melalui chat, 2026-12-22, bersama gambar UI
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, UI-003, SDLC-001, FLOW-013, AUTH-011, AUTH-013, QA-004

## 1. Tujuan dan pengguna

Dari satu halaman, Developer, QA, dan PO tahu apa giliran mereka, siapa yang ditunggu, dan apa yang selesai.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                                     | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                           | Role           | Bukti minimum (E-level) |
| ------ | ----------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------- |
| REQ-1  | Ketepatan tidak menyalahkan orang yang menunggu | AC-1.1 | Given Subtask Developer dikirim sebelum tenggat dan masih direview, When tenggat lewat, Then statusnya "Menunggu orang lain", bukan Telat                                                            | Developer      | E3                      |
|        |                                                 | AC-1.2 | Given Subtask Developer selesai, Then ketepatannya dinilai dari kirim terakhir ke QA; dikembalikan lalu dikirim lagi lewat tenggat berarti "Selesai telat"                                           | Developer      | E3                      |
|        |                                                 | AC-1.3 | Given tidak ada catatan kirim ke QA, Then dinilai dari tanggal selesai dengan alasan "tanggal kirim tidak tercatat"; histori tidak direka                                                            | Developer      | E3                      |
|        |                                                 | AC-1.4 | Given Subtask QA lewat tenggat, When Subtask Developer yang diuji belum semua dikirim, Then "Menunggu orang lain" beserta "n dari m Subtask siap"; setelah semua dikirim kembali Telat               | QA             | E3                      |
| REQ-2  | Daftar tindakan per peran                       | AC-2.1 | Given peran Developer, QA, atau PO, Then "Giliran kamu" berisi hanya yang bisa ia kerjakan sekarang, paling mendesak di atas, dan tombolnya membuka halaman kerja yang tepat di Workspace yang tepat | Semua          | E3 + E4                 |
|        |                                                 | AC-2.2 | Given satu kerjaan terbuka, Then ia ada di tepat satu daftar: Giliran kamu atau Menunggu orang lain                                                                                                  | Semua          | E3                      |
|        |                                                 | AC-2.3 | Given pertanyaan belum dijawab, Then giliran orang yang disebut; tanpa sebutan, giliran pelaksana task; bila penanya sendiri pelaksananya atau task belum punya pelaksana, giliran PO                | Semua          | E3                      |
|        |                                                 | AC-2.4 | Given kerjaan atau diskusi yang tidak boleh dibaca pemanggil, Then tidak muncul di laporan; tanpa sesi 401                                                                                           | Semua          | E3                      |
| REQ-3  | Progres per peran                               | AC-3.1 | Given PO, Then setiap Feature berjalan di Workspace-nya tampil dengan tenggat, Dev selesai, QA selesai, sedang di siapa, dan yang perlu diperhatikan                                                 | PO             | E3                      |
|        |                                                 | AC-3.2 | Given Feature disetujui rilis dan belum masuk rilis produk mana pun, Then tampil di "Siap masuk rilis"; yang sudah masuk rilis tidak                                                                 | PO             | E3                      |
|        |                                                 | AC-3.3 | Given Feature yang diuji QA, Then "Yang menahan sign-off" selalu sama dengan hasil gate penyelesaian QA                                                                                              | QA             | E3                      |
| REQ-4  | Susunan halaman                                 | AC-4.1 | Given data nyata, Then halaman mengikuti gambar per peran di 390, 768, 1280 px, Light dan Dark, tanpa scroll horizontal halaman                                                                      | Semua          | E4 lokal                |
|        |                                                 | AC-4.2 | Given orang dengan dua jenis kerjaan, Then ada satu tab per jenis                                                                                                                                    | PO + pelaksana | E2 + E3                 |
|        |                                                 | AC-4.3 | Given beban harian di atas 100%, Then harinya terlihat di judul walau bagian itu terlipat; hari libur dan cuti tertulis Libur atau Cuti                                                              | Developer, QA  | E2 + E3                 |
| REQ-5  | Leader Hub memakai aturan yang sama             | AC-5.1 | Given Subtask Developer yang sudah dikirim ke QA, Then Laporan tim dan Ikhtisar tidak menghitungnya telat                                                                                            | Owner / Admin  | E3                      |
|        |                                                 | AC-5.2 | Given Owner/Admin tanpa Subtask yang belum selesai dan tanpa peran PO, Developer, atau QA di Workspace aktif lain, Then menu Laporan Saya tidak tampil; begitu punya salah satunya, menu tampil      | Owner / Admin  | E2 + E3                 |
|        |                                                 | AC-5.3 | Given Owner/Admin membuka Leader Hub, Then "Perlu tindakanmu" berisi keputusan yang menunggu dia                                                                                                     | Owner / Admin  | E2 + E4                 |
| REQ-6  | Laporan Support                                 | AC-6.1 | Given angka SLA sudah ditetapkan, Then Support melihat tiket yang mendekati atau melewati SLA                                                                                                        | Support        | E3                      |

## 3. User flow

```mermaid
flowchart TD
    A["Layar: Laporan Saya"] -->|GET /me/work-report| B{"Backend"}
    B -->|ok, satu peran| C["Bagian peran itu"]
    B -->|ok, dua peran| T["Tab per jenis kerjaan"]
    B -->|bukan anggota Workspace| D["State: permission-denied"]
    B -->|error| E["State: error + Coba lagi"]
    C -->|klik kartu| F["Daftar yang dihitung kartu itu"]
    C -->|klik tombol| G["Halaman Subtask, Feature, Bug, atau Rilis"]
    G -->|Kembali| A
```

| Langkah | Layar / route | Aksi user                   | Respons sistem                                                     | AC terkait     |
| ------- | ------------- | --------------------------- | ------------------------------------------------------------------ | -------------- |
| 1       | `/my-report`  | Buka halaman                | Kartu, Giliran kamu, Menunggu orang lain, progres, selesai         | AC-2.1, AC-4.1 |
| 2       | `/my-report`  | Klik kartu                  | Pindah ke daftar yang dihitung; untuk Developer filter ikut terisi | AC-2.1         |
| 3       | `/my-report`  | Klik tombol di Giliran kamu | Workspace aktif berpindah dan halaman kerja terbuka                | AC-2.1         |
| 4       | `/my-report`  | Klik angka selesai          | Daftar di balik angka, 50 terbaru                                  | AC-2.1         |

## 4. Wireframe per state

### Layar: Laporan Saya — route `/my-report`

| State                 | Wireframe / link                                                                        | Catatan                                                     |
| --------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Default (berisi data) | [Developer](design/01-developer.webp), [QA](design/02-qa.webp), [PO](design/03-po.webp) | Galeri Komponen menampilkan ketiganya dari fixture berlabel |
| Loading               | Skeleton 4 kartu dan 2 panel                                                            | `aria-busy`                                                 |
| Empty                 | "Tidak ada yang menunggu tindakanmu."                                                   | Per bagian, bukan satu halaman                              |
| Error                 | Alert + Coba lagi                                                                       |                                                             |
| Disabled              | Export CSV nonaktif bila daftar kosong                                                  |                                                             |
| Permission-denied     | "Laporan tidak dapat dibuka"                                                            | Belum menjadi anggota Workspace mana pun                    |

| Breakpoint | Perbedaan layout                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| Phone      | 2 kartu per baris; tabel menjadi daftar; Beban dan Semua kerjaan terlipat ([contoh](design/01-developer-phone.webp)) |
| Tablet     | Tabel menjadi daftar sampai 1179 px karena Sidebar memakai tempat                                                    |
| Desktop    | 4 kartu; dua panel berdampingan; tabel                                                                               |

### Komponen Atomic

| Kebutuhan                   | Komponen yang dipakai ulang (`apps/web/src/components/ui`) | Komponen baru? alasan                                                                             |
| --------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Kartu, tombol, progres, tab | `Card`, `Button`, `ProgressBar`, `Tabs`, `Modal`, `Select` | `ProgressBar` mendapat varian `ink` untuk progres yang belum selesai                              |
| Panel yang bisa dilipat     | —                                                          | `ReportPanel`, `ReportFold`: judul harus tetap menampilkan ringkasan dan ikut menjadi nama region |
| Daftar tindakan             | —                                                          | `ReportEntryList`, `ReportSummaryCards`, `ProgressTables`, `CompletedSummary`, `RoleSectionView`  |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Email laporan terjadwal, periode bebas, dan membandingkan antar orang.

## 7. Unknown yang tersisa

| Pertanyaan                                                                                    | Memengaruhi AC | Status                                                                                   |
| --------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------- |
| Apakah pertanyaan pelaksana di task-nya sendiri, tanpa menyebut siapa pun, memang giliran PO? | AC-2.3         | Diputuskan untuk P1: ya, karena tidak ada orang lain yang ditunjuk; ditinjau saat UAT PO |
