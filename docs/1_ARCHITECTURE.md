# 1. Architecture & Technical Foundation — Qlick Hub SSoT

**Status:** Active Single Source of Truth (SSoT)
**Scope:** Domain Model, Hierarchy, Authorization (RBAC), Data Schema, and Security Architecture.

---

## 1. Product Vision & Overview

**Qlick Hub** adalah platform kolaborasi pengiriman perangkat lunak berbasis _QA-Native Work Hub_. Platform ini menghubungkan Product Owner (PO), Developer (Frontend, Backend, Mobile, Fullstack), dan Quality Assurance (QA) dalam satu alur kerja terpadu untuk orkestrasi tugas, pelacakan kebutuhan (_requirement traceability_), eksekusi pengujian (_test execution_), hingga keputusan rilis (_release decision_).

### Pertanyaan Kunci yang Dijawab Work Hub

Tanpa berpindah halaman, setiap anggota tim dapat menjawab 3 pertanyaan fundamental:

1. **Apa yang sedang kita kirimkan?** (_What are we delivering?_)
2. **Kebutuhan & dokumen mana yang mendefinisikannya?** (_Which requirement & document define it?_)
3. **Apakah QA telah membuktikan kesiapannya?** (_Has QA proved it is ready?_)

---

## 2. Diagram Arsitektur Sistem & Batasan Keamanan

```mermaid
graph TB
    subgraph Client["Frontend Client (apps/web)"]
        UI["React 18 + Vite + Tailwind CSS"]
        State["Redux Toolkit / Thunk Store"]
        UI --> State
    end

    subgraph ContractBoundary["API Contract Boundary (packages/contracts)"]
        Contracts["TypeScript Interfaces, DTOs & Validation Schemas"]
    end

    subgraph Server["Backend API (apps/api)"]
        Router["Express API Router (/v1)"]
        AuthMiddleware["Workspace Auth & RBAC Policy Guards"]
        Controllers["Module Controllers"]
        Services["Business Domain & Policy Services"]
        SequelizeORM["Sequelize ORM Models & Migrations"]

        Router --> AuthMiddleware
        AuthMiddleware --> Controllers
        Controllers --> Services
        Services --> SequelizeORM
    end

    subgraph DataStorage["Data & Storage Infrastructure"]
        Postgres[("PostgreSQL Database\n(Canonical Migrations)")]
        GDrive[("Google Drive Connector\n(Encrypted Attachments)")]
    end

    Client <== "Authenticated REST JSON" ==> Router
    Client -. "Consumes Shared Types" .-> ContractBoundary
    Server -. "Implements & Validates" .-> ContractBoundary
    SequelizeORM <== "Transactional SQL" ==> Postgres
    Services <== "Server-Side Service Account" ==> GDrive

    classDef client fill:#E2F8CB,stroke:#84CC16,stroke-width:2px,color:#141413;
    classDef server fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef db fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef boundary fill:#F1F5F9,stroke:#64748B,stroke-width:2px,stroke-dasharray: 5 5,color:#334155;

    class UI,State client;
    class Router,AuthMiddleware,Controllers,Services,SequelizeORM server;
    class Postgres,GDrive db;
    class ContractBoundary,Contracts boundary;
```

---

## 3. Glosarium Domain & Terminologi Resmi

| Istilah Resmi                   | Definisi                                                                                                                                                        | Istilah yang Harus Dihindari        |
| :------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| **Workspace**                   | Ruang kerja proyek terisolasi yang diakses pengguna yang terautentikasi, menaungi seluruh folder, task, requirement, dan anggota tim.                           | _tenant, board, project container_  |
| **Project Member**              | Pengguna yang terdaftar dalam satu Workspace dengan peran tertentu (`owner`, `admin`, `po`, `dev`, `qa`, `support`; `support` hanya untuk tiket user, ADR-049). | _collaborator, participant, guest_  |
| **Folder & Subfolder**          | Struktur pengelompokan hierarkis di dalam Workspace (maksimal kedalaman 2 level).                                                                               | _category, group, directory_        |
| **Feature / Story (Root Task)** | Task tingkat atas di dalam folder yang menjadi kontainer utama pengiriman fitur.                                                                                | _epic table, feature record_        |
| **Subtask**                     | Unit eksekusi turunan langsung dari Root Task untuk delivery spesifik (Frontend, Backend, Mobile, Fullstack, atau QA).                                          | _child task, nested task_           |
| **Product Brief**               | Dokumen primer berversi pada Feature yang memiliki konteks, referensi eksternal, In Scope, dan Out of Scope.                                                    | _requirement list, test checklist_  |
| **Requirement**                 | Definisi spesifikasi kebutuhan berskala Workspace yang dapat dihubungkan ke banyak task (_many-to-many_).                                                       | _spec item, task requirement_       |
| **Acceptance Criteria**         | Kriteria penerimaan yang terdefinisi di bawah Requirement dengan identitas UUID stabil.                                                                         | _checklist item, acceptance bullet_ |
| **Temuan Requirement**          | Catatan kekurangan Requirement dalam konteks satu Feature sebelum atau selama delivery; bukan Test Result atau Bug.                                             | _QA failure, employee mistake_      |
| **Posisi Triage**               | Pandangan append-only Product, Development, atau QA tentang klasifikasi penyebab proses suatu temuan.                                                           | _individual score, blame label_     |
| **Evidence**                    | Bukti pengujian terotentikasi dan persisten (tangkapan layar, rekaman video, log) yang diunggah ke storage atau ditautkan via HTTPS.                            | _proof, attachment link_            |

---

## 4. Diagram Relasi Entitas & Hierarki Data

Penugasan Spec mengikuti [ADR-036](adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md).
`tasks.assignment_mode` menyimpan `assigned` (default kompatibilitas) atau `open`.
CHECK database membatasi open pada subtask tanpa assignee; root selalu assigned. Data/API manual
lama dengan assignee kosong tetap assigned dan tidak otomatis tersedia untuk klaim. Spec baru
memilih mode secara eksplisit: assigned memerlukan anggota, open tanpa anggota. Status eksekusi
dan mode penugasan merupakan dua hal terpisah; perubahan mode tidak menyatakan penyelesaian QA.
Index parsial `idx_tasks_open_claim_queue` membatasi antrean pada open aktif, belum ditugaskan,
tidak terhapus dan nonterminal, dengan Workspace sebagai kolom pertama.

```mermaid
erDiagram
    WORKSPACE ||--o{ FOLDER : "contains (max depth 2)"
    WORKSPACE ||--o{ PROJECT_MEMBER : "has members"
    WORKSPACE ||--o{ REQUIREMENT : "owns"

    FOLDER ||--o{ TASK : "groups (Feature/Story)"

    REQUIREMENT ||--o{ ACCEPTANCE_CRITERIA : "defines"
    REQUIREMENT ||--o{ TASK_REQUIREMENT : "links"
    TASK ||--o{ TASK_REQUIREMENT : "linked to"

    TASK ||--o{ SUBTASK : "divides into (1 level: Dev/QA)"
    TASK ||--o{ TASK_ATTACHMENT : "stores evidence"
    TASK ||--o{ QA_DOCUMENT : "references"
    TASK ||--o{ QA_SIGNOFF : "validated by"
    TASK ||--o{ RELEASE_DECISION : "gated by"
    TASK ||--o{ FEATURE_READINESS_REVIEW : "reviewed for readiness"
    TASK ||--o{ FEATURE_READINESS_BASELINE : "captures readiness"
    FEATURE_READINESS_BASELINE ||--|{ REQUIREMENT : "snapshots"
    TASK ||--o{ REQUIREMENT_FINDING : "captures requirement gaps"
    REQUIREMENT ||--o{ REQUIREMENT_FINDING : "referenced by snapshot"
    REQUIREMENT_FINDING ||--o{ FINDING_CLARIFICATION : "clarified through"
    REQUIREMENT_FINDING ||--o{ TRIAGE_POSITION : "reviewed by roles"
    REQUIREMENT_FINDING ||--o{ TRIAGE_DECISION : "classified through"
    REQUIREMENT_FINDING ||--o{ FINDING_STATUS_EVENT : "resolved or reopened"

    TASK ||--o{ TEST_CASE : "covered by"
    TEST_CASE ||--o{ TEST_RUN : "executed in"
    TEST_RUN ||--o{ TEST_RESULT : "produces (immutable)"

    TEST_RESULT ||--o{ BUG : "triggers on failure"
    SUBTASK ||--o{ BUG : "assigned for fix"
    BUG ||--o{ BUG_ACTIVITY : "audit log"
```

### Aturan Hierarki Data

1. **Folder Depth**: Maksimal 2 level folder di dalam Workspace (`Folder → Subfolder`).
2. **Task Nesting**: Hanya 1 tingkat subtask langsung di bawah Root Task. Dilarang arbitrer subtask bertingkat (_nested subtasks of subtasks_).
3. **Requirement Ownership**: Requirement dimiliki pada tingkat Workspace dan dihubungkan ke parent Task via `task_requirements` (_many-to-many_).
4. **Context Ownership**: Product Brief pada root Feature / Story memiliki konteks, referensi
   eksternal umum, In Scope, dan Out of Scope. Requirement memiliki kebutuhan delivery, URL sumber
   spesifik, dan Acceptance Criteria stabil. Acceptance Criteria pada versi Product Brief lama
   dipertahankan sebagai histori tetapi bukan sumber kanonikal. Keputusan lengkap dicatat dalam
   [ADR-010](adr/ADR-010-PRODUCT-BRIEF-REQUIREMENT-CONTEXT-OWNERSHIP.md).

Jadwal parent/child mengikuti [Workflow — Jadwal Subtask dalam Feature](2_WORKFLOW_AND_ROLES.md#jadwal-subtask-dalam-feature) (`DOMAIN-005`).

### Baseline Kesiapan Feature

- Status Requirement `active` menyatakan definisi Requirement dapat digunakan; status itu bukan
  bukti bahwa satu Feature sudah **Siap Dikerjakan**.
- Baseline kesiapan mengikat root Feature pada versi Product Brief, Requirement, dan Acceptance
  Criteria yang telah ditinjau. Requirement tetap satu entitas Workspace dan tidak diduplikasi per
  Feature; perubahan definisi bersama tidak diam-diam mengganti baseline Feature lain.
- Baseline terbentuk otomatis ketika Product Brief Feature disetujui, minimal satu Requirement
  `active` tertaut ke Feature atau Subtask-nya, tidak ada Requirement tertaut yang non-aktif, dan
  setiap Requirement aktif memiliki Acceptance Criterion aktif ([ADR-032](adr/ADR-032-AUTO-READINESS-BASELINE-AND-QA-TEST-CASE-LIFECYCLE.md)). Masukan Development dan QA
  tetap dicatat dan ditautkan bila ada, tetapi tidak lagi menghalangi baseline. Planner tetap dapat
  menetapkan baseline manual dengan syarat isi yang sama. Temuan kritis yang belum selesai
  menghalangi pekerjaan baru terhadap baseline tersebut.
- Pengecualian darurat hanya dapat ditetapkan Owner/Admin aktif dengan scope, alasan, masa berlaku,
  dan event audit append-only. Pengecualian tidak menghapus temuan atau menyatakan data lengkap.
- Data lama tanpa bukti deterministik tetap berstatus belum terverifikasi/tidak tersedia dan tidak
  boleh direkayasa dari keadaan terbaru atau catatan bebas. Backfill baseline hanya dicatat atas
  nama penyetuju Product Brief yang tersimpan; Feature tanpa penyetuju tercatat dilewati.
- P1A menyediakan record review dan baseline append-only, snapshot Product Brief/Requirement/AC,
  deteksi perubahan, RBAC, audit, dan guard penghapusan dalam **mode observasi**. Baseline belum
  menghalangi pembuatan atau dimulainya Subtask; enforcement penuh baru boleh diaktifkan setelah
  pilot, remediasi data, dan keputusan rollout berikutnya.
- P1B menyediakan Temuan Requirement yang wajib menunjuk Requirement dalam cakupan root Feature,
  snapshot Requirement saat pelaporan, klarifikasi, posisi Product–Development–QA, keputusan triage
  berversi, serta status selesai/dibuka kembali. Seluruh record tersebut append-only dan tidak
  menghasilkan Test Result atau Bug.
- Posisi terbaru ketiga kelompok yang sama menghasilkan keputusan konsensus deterministik. Bila
  seluruh kelompok sudah memberi posisi tetapi berbeda, hanya Owner/Admin aktif yang dapat mencatat
  klasifikasi proses; keputusan menyimpan ID posisi yang menjadi dasarnya dan pendapat berbeda tidak
  dihapus. Planner dapat menyelesaikan temuan hanya ketika hasil triage masih sesuai posisi terbaru.
- Temuan kritis terbuka dihitung backend dan ditampilkan sebagai penghalang dalam mode observasi.
  P1B belum mengubah state machine Subtask atau release readiness; hard gate tetap menunggu pilot dan
  keputusan rollout P1C.
- Keputusan lengkap dicatat dalam
  [ADR-013](adr/ADR-013-SDLC-READINESS-TRIAGE-REVIEW-AND-LEGACY-GOVERNANCE.md).

### Penghapusan Permanen Requirement yang Salah Dibuat

- Permanent deletion hanya merupakan jalur koreksi untuk Requirement yang salah dibuat dan belum
  menjadi bagian dari bukti delivery. Deprecated tetap menjadi jalur untuk Requirement yang pernah
  dipakai atau hanya sudah tidak berlaku.
- Hanya Planner dengan membership aktif (`owner`, `admin`, `po`) yang dapat menjalankannya melalui
  backend terotentikasi dengan konfirmasi eksplisit.
- Requirement yang dipilih wajib sedang tertaut ke Task konteks dan tidak boleh tertaut ke Task atau
  Subtask lain, Test Case legacy/kanonikal, versi Test Case yang mencakup Kriteria Penerimaannya, Bug,
  baseline kesiapan, atau Temuan Requirement. Satu dependency saja menggagalkan seluruh batch.
- Transaksi menghapus link pada Task konteks, Acceptance Criteria milik Requirement, dan Requirement,
  lalu menyimpan ringkasan kode/judul pada Task Activity. Hasil pengujian dan histori delivery tidak
  pernah dihapus oleh jalur ini.
- Keputusan lengkap dicatat dalam
  [ADR-012](adr/ADR-012-GUARDED-MISTAKEN-REQUIREMENT-DELETION.md).

### Identitas Test Case Otomatis

- `test_cases.external_reference` tetap menjadi identitas tampilan unik dalam satu Workspace dan
  tetap menerima referensi eksplisit dari integrasi atau impor lama.
- Insert baru tanpa referensi memperoleh nomor `TC-0001`, `TC-0002`, dan seterusnya dari
  `test_case_reference_counters`. Counter dimiliki Workspace, tidak digunakan ulang setelah Test
  Case dihapus, dan dialokasikan oleh trigger PostgreSQL agar aman terhadap penyimpanan bersamaan.
- Referensi eksplisit berbentuk `TC-<angka>` memajukan counter Workspace bila angkanya lebih besar;
  referensi non-numerik tidak mengubah counter. Unique index kanonikal pada
  `(workspace_id, external_reference)` tetap menjadi pertahanan konflik terakhir.
- `scenario_kind` menerima `positive`, `negative`, atau `edge`. Nilai `edge` digunakan untuk
  kondisi batas yang valid tetapi berada pada nilai minimum, maksimum, kosong, transisi, atau batas
  aturan bisnis.

### QA Evidence, Scope, dan Assurance Transition

Kebijakan target yang disetujui pada [ADR-014](adr/ADR-014-QA-EVIDENCE-EXECUTION-AND-RELEASE-ASSURANCE.md)
mengikat setiap Test Run baru pada root Feature, QA Subtask assignee, Test Cycle/kandidat, versi Test
Case, baseline, build, dan environment. Setiap Result `passed`, `failed`, atau `blocked` memerlukan
Evidence Manifest yang disegel, dengan image/video yang dapat dipreview melalui jalur terautentikasi.
Requirement coverage tetap tersedia untuk kompatibilitas, tetapi release gate akan memakai
Acceptance Criterion aktif yang dibekukan dalam baseline Feature.

Bug dari Result gagal/blocked akan memperoleh Resolution Event dan Retest Attempt formal yang
menunjuk Result baru serta Evidence Manifest-nya; Evidence asal, resolusi, dan seluruh retest tetap
terlihat kronologis. Record lama tanpa scope ini tetap legacy/unverified sampai relasinya dapat
dibuktikan deterministik. Implementasi additive dan enforcement bertahap tercatat pada
[QA Execution dan Release Assurance Plan](plans/QA_EXECUTION_RELEASE_ASSURANCE_PLAN.md); kebijakan
runtime saat ini masih transitional sampai S1–S7 selesai.

### Aktivasi Test Case oleh QA Assignee

[ADR-015](adr/ADR-015-QA-DIRECT-TEST-CASE-ACTIVATION.md) menghapus persetujuan PO wajib sebelum
pengujian normal. Backend mengizinkan QA assignee mengubah `draft → active` hanya bila setiap
Requirement pada Test Case terbukti berada pada root Feature dari QA Subtask yang ditugaskan kepada
aktor. PO mendapat notifikasi persisten dan dapat mengembalikan Test Case aktif ke `draft` untuk
revisi atau mengarsipkannya. Run historis selalu menunjuk revisi yang telah disegel; ia tidak
berubah ketika Test Case kembali menjadi draf.

---

## 5. Model Keamanan & Otorisasi (RBAC)

```mermaid
graph TD
    User["Authenticated User"] --> MemberCheck{"Has Active Workspace Membership?"}
    MemberCheck -- "No" --> Deny403["403 Forbidden / 401 Unauthorized"]

    MemberCheck -- "Yes" --> RoleRouter{"Identify Member Role"}

    RoleRouter -->|"owner / admin"| FullControl["Workspace Governance\n- Manage Members & Dev Specialties\n- Plan Folders, Tasks, Subtasks\n- Approve / Reject Releases\n- Audited QA break-glass only"]
    RoleRouter -->|"po (Product Owner)"| POControl["Feature & Quality Planning\n- Manage Requirements & Folders\n- Plan Tasks & Subtasks\n- Request Test Case Revision / Archive\n- Formal Release Decisions"]
    RoleRouter -->|"dev (Developer)"| DevControl["Delivery Execution\n- Execute Assigned Subtask (todo → in_review)\n- Resolve Bugs\n- Upload Tech Evidence\n- (Parent Task creation ONLY if delegated)"]
    RoleRouter -->|"qa (Quality Assurance)"| QAControl["Assignment-bound Quality Assurance\n- Author & activate scoped Test Cases\n- Execute scoped Runs & sealed Results\n- Log Bugs & formal Retest Attempts\n- Submit QA Sign-offs"]

    classDef deny fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;
    classDef owner fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef po fill:#E0E7FF,stroke:#4F46E5,stroke-width:2px,color:#312E81;
    classDef dev fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef qa fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;

    class Deny403 deny;
    class FullControl owner;
    class POControl po;
    class DevControl dev;
    class QAControl qa;
```

### Aturan Delegasi Pembuatan Task

- `owner` atau `admin` dapat memberikan delegasi izin pembuatan parent-Task yang bersifat aktif dan berbatas waktu (_expiring delegation_) kepada anggota `dev` atau `qa`. Tanpa tanggal akhir, izin berlaku 30 hari; izin tidak pernah tanpa batas ([ADR-063](adr/ADR-063-WORK-CHANGES-FOLLOW-RESPONSIBILITY.md)).
- **Batasan Mutlak**: Delegasi izin ini **hanya** berlaku untuk parent-Task dan **tidak pernah** mengizinkan perencanaan subtask.

### Kepemilikan Mutasi Pesan Discussion

- Membaca dan mengirim pesan pada Discussion Task mengikuti akses baca task itu (`AUTH-013`,
  [ADR-062](adr/ADR-062-FEATURE-CONTENT-READ-ACCESS.md)).
- Hanya akun penulis pesan yang sedang terautentikasi (`actorId === authorId`) dapat mengedit atau
  melakukan soft-delete atas pesan tersebut, termasuk pesan utama dan reply.
- Role Workspace tidak memberi hak moderasi pesan milik akun lain. Owner, Admin, PO, Developer, dan
  QA tunduk pada aturan kepemilikan yang sama.
- Backend wajib menolak edit atau delete oleh non-penulis dengan `403 Forbidden`; penyembunyian
  tombol pada UI hanya presentasi dan tidak menggantikan pemeriksaan tersebut.
- Pesan yang dihapus tetap menggunakan tombstone persisten agar riwayat Discussion tidak diam-diam
  ditulis ulang. Keputusan ini dicatat dalam
  [ADR-009](adr/ADR-009-DISCUSSION-AUTHOR-ONLY-MUTATION.md).

### Penghapusan Permanen Workspace

- Hanya persisted Workspace Owner yang dapat menghapus permanen Workspace; global role atau
  membership Admin tidak cukup.
- Workspace wajib sudah diarsipkan dan Owner wajib mengonfirmasi nama Workspace saat ini secara
  persis. Aksi tidak dapat dibatalkan.
- Penghapusan menghapus seluruh record milik Workspace dan direktori attachment pada storage,
  sementara akun pengguna tetap dipertahankan.
- Backend mengunci dan memvalidasi Workspace di dalam transaksi. Record database dihapus lebih dulu
  dan storage terakhir sebelum commit: penghapusan yang ditolak database tidak pernah menyentuh
  attachment. Kegagalan cleanup storage membatalkan penghapusan database dan tidak boleh dilaporkan
  sebagai sukses.
- Tabel yang dihapus dibaca dari skema (semua yang punya `workspace_id`), bukan dari daftar tertulis,
  sehingga tabel baru ikut terhapus.
- Keputusan dan pengecualian retensi audit ini dijelaskan dalam
  [ADR-008](adr/ADR-008-WORKSPACE-PERMANENT-DELETION.md).

### Reset Kredensial dan Pencabutan Sesi

- Reset password administratif selalu menyebut `workspaceId` secara eksplisit dan hanya dapat
  dijalankan oleh anggota aktif dengan peran `owner` atau `admin` pada Workspace yang sama dengan
  anggota target. Global role pada `users` tidak pernah menggantikan pemeriksaan membership ini.
- Owner dapat mereset anggota non-Owner. Admin hanya dapat mereset `po`, `dev`, atau `qa`; Admin
  tidak dapat mereset Owner, Admin lain, atau dirinya sendiri melalui jalur administratif.
- Reset melalui tautan satu kali atau oleh Owner/Admin mencabut seluruh sesi aktif pengguna target.
  Perubahan password mandiri yang telah memverifikasi password lama mempertahankan sesi saat ini
  dan mencabut seluruh sesi lainnya.
- Perubahan hash password, penghapusan token reset yang masih berlaku, dan pencabutan sesi terkait
  harus berada dalam satu transaksi database. Tautan reset satu kali mengunci record pengguna saat
  dikonsumsi agar permintaan bersamaan tidak dapat memakai token yang sama dua kali.
- Setiap reset password yang berhasil, perubahan password mandiri, dan reset oleh pengelola harus
  menghasilkan event audit autentikasi append-only dalam transaksi yang sama. Event hanya menyimpan
  identifier internal, jenis aksi, role Workspace yang relevan, jumlah sesi tercabut, dan waktu;
  password, token, cookie, email, URL, user-agent, alamat IP, dan secret tidak boleh disimpan.
- Pengguna dapat membaca event yang melibatkan dirinya. Pembacaan berdasarkan Workspace memerlukan
  membership aktif `owner` atau `admin` pada Workspace yang sama. Audit read authorization tetap
  ditegakkan backend.

Keputusan ini dijelaskan dalam
[ADR-004](adr/ADR-004-CREDENTIAL-RESET-SESSION-REVOCATION.md) dan
[ADR-005](adr/ADR-005-CREDENTIAL-SECURITY-AUDIT.md).

### Perlindungan Link Preview Terdistribusi

- Endpoint `GET /v1/meta/link-preview` tetap terotentikasi dan dibatasi **30 request per 60 detik per pengguna**. Alamat IP hanya menjadi fallback ketika identitas pengguna tidak tersedia.
- Production dan Preview memakai PostgreSQL masing-masing sebagai default counter store bersama, dengan rolling window 60 detik yang eksak dan atomik. Penguncian transaksi per identifier dan waktu database menjaga batas maksimal 30 marker request yang diterima. Cleanup bucket kedaluwarsa dilakukan bertahap, bukan timer dalam proses serverless. Upstash tetap didukung bila dipilih secara eksplisit untuk kompatibilitas. Pendekatan weighted two-bucket tidak memenuhi kontrak; memory per proses bukan enforcement global Production.
- Identifier counter disamarkan menggunakan HMAC dan secret backend khusus. UUID pengguna, alamat IP mentah, URL target, credential, dan secret tidak boleh disimpan dalam counter atau dikirim ke browser. Tabel/function PostgreSQL hanya untuk backend, dengan RLS tanpa policy klien dan tanpa akses publik.
- Runtime Production/Preview wajib memilih provider terdistribusi dan memiliki secret identifier. PostgreSQL memerlukan DATABASE_URL serta migrasi counter; kredensial Redis hanya wajib saat memilih Upstash. Konfigurasi wajib yang hilang harus menggagalkan startup. Migrasi harus diverifikasi sebelum provider PostgreSQL diaktifkan.
- Gangguan sementara atau timeout provider memakai fallback limiter memory lokal untuk menjaga ketersediaan, disertai warning tersanitasi. Selama degradasi ini perlindungan per-instance tetap aktif, tetapi konsistensi global tidak diklaim. PostgreSQL berbagi pool aplikasi dan menambah beban database; batas pool tidak boleh dinaikkan diam-diam untuk mengatasi beban ini.
- Respons penolakan tetap `429` dengan kode `RATE_LIMITED` dan header rate-limit standar. Analytics provider tidak diaktifkan untuk slice ini.
- Runtime Vercel mengatur Express untuk mempercayai tepat satu proxy hop. Vercel menimpa `X-Forwarded-For` dengan IP klien sebelum fungsi dipanggil; konfigurasi permisif `trust proxy = true` dilarang karena dapat melemahkan limiter berbasis IP.
- Vercel WAF dapat ditambahkan sebagai pertahanan IP di edge, tetapi tidak menggantikan enforcement per pengguna ini. Pilihan PostgreSQL dan aturan cutover tercatat di [ADR-006](adr/ADR-006-POSTGRESQL-LINK-PREVIEW-RATE-LIMIT.md), menggantikan pilihan provider wajib dalam [ADR-003](adr/ADR-003-DISTRIBUTED-LINK-PREVIEW-RATE-LIMIT.md). Saat beralih provider, drain/pause traffic link-preview sekurangnya 60 detik; deployment dengan provider berbeda tidak boleh diklaim berbagi counter.

### Pekerjaan Terjadwal (Scheduler)

- Pekerjaan terjadwal Production dijalankan oleh Supabase Cron (`pg_cron` + `pg_net`) di database Production yang memanggil route API `/v1/cron/*` (`AUTH-012`). Job yang ada: pengingat deadline harian `POST /v1/cron/deadline-reminders` dan pencatat akses berakhir `POST /v1/cron/membership-expiry` (per jam; hanya mencatat activity, tidak menentukan akses).
- Route `/v1/cron/*` hanya menerima `Authorization: Bearer <CRON_SECRET>` dengan perbandingan waktu-konstan. Secret hanya ada di runtime backend dan Supabase Vault; tidak boleh masuk Git, variabel `VITE_*`, browser, atau log. Tanpa secret, route menjawab `503` dan tidak menjalankan apa pun.
- Route ini dipasang sebelum pemeriksaan origin browser karena pemanggilnya bukan browser; semua route lain yang mengubah state tetap melewati pemeriksaan origin. Route tidak membawa identitas pengguna dan tidak menerima parameter scope.
- Job wajib idempoten: pengiriman scheduler bisa ganda atau terlewat. Pengingat deadline memakai `idempotency_key` unik per task, penerima, dan tanggal. Keputusan dan aturan pengingat tercatat di [ADR-040](adr/ADR-040-SCHEDULED-JOBS-VIA-SUPABASE-CRON.md).

### Akses Baca Data Task

- Planner (Owner, Admin, PO) membaca semua task di Workspace. Developer dan QA membaca sebuah task beserta data yang melekat padanya hanya bila task itu ditugaskan kepada mereka, mereka pelapornya, atau mereka memegang Subtask di Feature yang sama (`AUTH-013`).
- Aturan ini berlaku untuk detail task, daftar Subtask, eksekusi tes, tautan referensi, Product Brief, dokumen task, riwayat aktivitas, acceptance checks, lampiran, requirement task, delivery trace, catatan rilis, readiness beserta temuannya, handoff, dan ringkasan alur QA.
- Membaca diskusi task juga mengikuti aturan ini (keputusan Owner 2026-11-16). Backend menegakkan aturan ini; halaman yang tersembunyi di UI bukan otorisasi (`AUTH-002`). Keputusan tercatat di [ADR-043](adr/ADR-043-TASK-SCOPED-READ-ACCESS.md).
- Aturan yang sama berlaku untuk isi Feature di route tingkat Workspace dan MCP: riwayat, daftar task, Requirement, dokumen, Feature Spec, Test Case beserta run dan aktivitasnya, siklus uji, sandbox, matriks keterlacakan, dan kesiapan rilis gabungan. Daftar disaring, rincian ditolak 403. Requirement, dokumen, dan Test Case bersama terbaca bila salah satu Feature pemakainya terbaca, tanpa membuka Feature lain; yang tidak dipakai Feature mana pun tetap terbaca. Service baru memakai `featureContentAccess.ts`, bukan pemeriksaan keanggotaan saja.
- Menulis komentar dan temuan kesiapan mensyaratkan akses baca. Penerima komentar realtime dan notifikasinya dihitung saat dikirim; orang yang disebut tanpa akses hanya diberi tahu bahwa ia disebut. Di Timeline Tim, beban dan tanggal terlihat semua anggota, judul hanya untuk yang berhak ([ADR-062](adr/ADR-062-FEATURE-CONTENT-READ-ACCESS.md)).

### Anggota & Akses Lintas Workspace

- Ringkasan akses lintas Workspace (`GET /v1/me/member-access`) hanya memuat Workspace tempat aktor menjadi Owner atau Admin. Keanggotaan seseorang di Workspace lain tidak pernah ditampilkan; aktor yang tidak mengelola Workspace mana pun ditolak (`AUTH-014`).
- Setiap perubahan akses tetap memakai endpoint dan aturan per Workspace yang sudah ada; tidak ada entitas Organization atau peran admin organisasi. Pengecualiannya kirim ulang dan batalkan undangan yang belum aktif (`POST /v1/me/member-access/:userId/resend-invite`, `POST /v1/me/member-access/:userId/cancel-invite`): keduanya hanya menyentuh Workspace aktif (tidak diarsipkan) yang dikelola aktor tempat orang itu menjadi anggota, menolak akun yang sudah aktif (409), dan menjawab 404 untuk orang di luar lingkup itu. Kirim ulang mengganti token sehingga tautan lama tidak berlaku; batalkan tercatat sebagai `member_removed` dengan alasan `invitation_canceled` dan mematikan tautan bila orang itu tidak lagi punya keanggotaan. Keputusan tercatat di [ADR-046](adr/ADR-046-MEMBER-ACCESS-HUB-AND-TIME-BOUND-MEMBERSHIP.md).
- Template peran (`/v1/me/role-templates`) disimpan per orang di `member_role_templates` dan hanya terlihat oleh pemiliknya. Template tidak memberi akses apa pun; isinya hanya boleh Workspace aktif yang dikelola pemilik, dan entri untuk Workspace yang sudah diarsipkan atau tidak lagi dikelola ditandai tidak tersedia lalu dilewati saat dipakai.
- Keanggotaan bisa diberi batas waktu (`workspace_members.expires_at`, `PUT /v1/workspaces/:workspaceId/members/:memberUserId/expiry`, Owner/Admin; Owner Workspace tidak bisa dibatasi, Admin tidak bisa membatasi Admin lain atau diri sendiri). Tanggal yang dipilih adalah hari terakhir akses menurut zona waktu Workspace. Begitu `expires_at` lewat, keanggotaan dianggap tidak ada di setiap query (default scope model dan query SQL mentah), sehingga setiap request ke Workspace itu ditolak seperti non-anggota (`AUTH-001`). Hub Anggota & Akses tetap menampilkannya sebagai "Akses berakhir" agar bisa diperpanjang; undang ulang memulihkannya. Job terjadwal hanya mencatat `membership_expired`.
- Role `support` (ADR-049, `AUTH-017`) hanya membuka modul tiket user. `requireWorkspaceMember` dan
  `requireActiveMember` menolaknya kecuali route/service mengizinkan `support` secara eksplisit; ia tidak
  bisa menjadi assignee Task, tidak menerima stream realtime Task, dan tidak ikut di Bug Hub lintas
  Workspace. Data pelapor tiket (nama, ID pelanggan) hanya dibaca Support, QA, Owner, dan Admin.
- Impor anggota dari CSV (`POST /v1/me/member-access/import`) memvalidasi setiap baris di server terhadap Workspace aktif yang dikelola aktor. Pratinjau tidak mengubah apa pun; commit memproses semua baris valid dalam satu transaksi dengan aturan yang sama seperti undangan biasa (tanpa peran Owner), lalu mengirim email undangan setelah transaksi selesai. Baris tidak valid dilaporkan dan dilewati (`AUTH-014`).

### Relasi Task Lintas Workspace

- Relasi antar task (`blocks`, `relates_to`, `duplicates`; `/v1/workspaces/:workspaceId/tasks/:taskId/relations`) hanya dibuat atau dihapus oleh Planner (Owner/Admin/PO) Workspace task sumber yang juga anggota aktif Workspace task tujuan; task tujuan yang tidak dikenal atau di luar keanggotaan sama-sama ditolak 403. Membaca relasi mengikuti akses baca task (`AUTH-013`); detail task di sisi lain hanya tampil bila pembaca boleh membaca task itu, selain itu hanya jenis relasi dan rentang tanggal (`AUTH-016`, `AUTH-011`). Keputusan tercatat di [ADR-047](adr/ADR-047-CROSS-WORKSPACE-TASK-RELATIONS.md).

### Kapasitas Pribadi dan Cuti

- Kapasitas pribadi dan cuti (`/v1/me/capacity`, `/v1/me/time-off`, `/v1/users/:userId/capacity`, `/v1/users/:userId/time-off`) hanya dapat dibaca dan diubah oleh orang itu sendiri, atau oleh Owner/Admin dari Workspace aktif tempat orang itu menjadi anggota aktif. Pihak lain ditolak 403, termasuk untuk id yang tidak ada, sehingga keberadaan akun tidak terungkap (`AUTH-015`).
- Kapasitas efektif dihitung di backend (`FLOW-012`); keputusan tercatat di [ADR-044](adr/ADR-044-WORK-CALENDAR-EFFORT-AND-CAPACITY.md).

### Batas Privasi Kapasitas Lintas Workspace

- Deteksi beban kerja anggota tim yang mencakup beberapa Workspace wajib menjaga kerahasiaan data proyek asal (`AUTH-011`).
- Jika aktor perencana memeriksa konflik penugasan atau timeline, detail subtask dari Workspace lain disamarkan (**redacted**) secara ketat (hanya menampilkan jumlah bentrok dan rentang tanggal; dilarang membocorkan judul task, nama Workspace, deskripsi, atau link) kecuali jika aktor terbukti memiliki membership aktif terautentikasi pada Workspace asal tersebut.
- Kebijakan ini diatur dalam [ADR-024](adr/ADR-024-WORKLOAD-CONFLICT-AND-CROSS-WORKSPACE-PRIVACY-BOUNDARY.md).

---

## 6. Arsitektur Teknis & Database

### A. Teknologi Inti

- **Frontend (`apps/web`)**: React 18+, Vite, React Router, Redux Toolkit, Redux Thunk, Tailwind CSS.
- **Backend (`apps/api`)**: Node.js, Express, TypeScript, Sequelize ORM, PostgreSQL.
- **Shared Contracts (`packages/contracts`)**: Satu-satunya jembatan tipe & kontrak API antara frontend dan backend.

### B. Prinsip Database & Mutasi Data

1. **PostgreSQL Default**: Seluruh data persisten dikelola via Sequelize dengan relasi formal dan foreign key. Raw SQL berparameter hanya digunakan untuk kebutuhan PostgreSQL-spesifik (`pgvector`, indeks khusus, analitik).
2. **Kanonikal Migrasi**: Setiap perubahan skema tabel wajib melalui file migrasi Sequelize di `apps/api/src/db/migrations/`, sesuai konfigurasi Sequelize CLI aktif.
3. **Transaksi & Audit**: Semua mutasi data jamak (_multi-record writes_) wajib dibungkus dalam `sequelize.transaction()` dan mencatat riwayat ke tabel audit/aktivitas Workspace.
4. **Audit relasi dan akses data**: Setiap perubahan model, migration, atau query menyatakan ownership/kardinalitas, foreign key dan aturan penghapusan yang relevan, scope Workspace, transaksi, serta indeks atau alasan tidak membutuhkan indeks. Jalur baca yang berubah diperiksa dari risiko N+1, unbounded read, sorting/filter tanpa indeks, dan kebocoran antar-Workspace; query plan pada PostgreSQL disposable diperlukan bila jalur tersebut berisiko atau hasil pengukuran memerlukannya.
5. **Bukti performa**: Perubahan yang berpotensi memengaruhi waktu muat, render, payload, query count, latency, atau kapasitas mencatat baseline atau alasan baseline belum tersedia, metode/environment pengukuran, hasil, serta batas yang masih tidak terverifikasi. Tidak ada angka ambang universal tanpa keputusan Product; perbandingan yang jujur lebih penting daripada klaim cepat tanpa pengukuran.

### C. Penyimpanan Berkas & Bukti (_Evidence Storage_)

- Dokumen dan file evidence disimpan secara persisten dengan relasi tabel `task_attachments`.
- Berkas fisik diunggah melalui server-side Google Drive connector yang aman.
- Pengunduhan dan preview berkas diakses melalui endpoint aplikasi terotentikasi atau URL berbatas waktu pendek (_short-lived signed URL_).
- Kredensial service account Google Drive, JWT secrets, dan `DATABASE_URL` **tidak boleh** diekspos ke browser.

### D. Batasan Tata Kelola AI (_AI Governance_)

- Setiap kapabilitas AI hanya menghasilkan draf usulan (_cited draft_).
- AI **dilarang keras** melakukan mutasi data produksi secara otomatis/otonom tanpa tindakan eksplisit (_Apply action_) dari pengguna yang terautentikasi. Pengecualian terbatas hanya berlaku pada server MCP resmi ([ADR-052](adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md)): publish Feature Spec v1 (`ADR-036`) dan write berbatas role Developer/QA v3 (`K3 = a`) diakui sebagai aksi delegasi pengguna apabila memakai token OAuth pribadi pengguna aktif dengan scope `mcp`, otorisasi backend penuh (`AUTH-001`, `AUTH-002`, Workspace aktif non-arsip), idempotency, dan audit `actor = agent` / `via = 'mcp'`. Sign-off QA, keputusan rilis, governance, delete, pengelolaan anggota/role, dan deployment/migrasi (`K6`) tetap dilarang via MCP dan wajib melalui UI/governance manusia (`AI-013`).
- Pemilihan atau perubahan provider, model, prompt/structured-output approach, fallback, atau data yang dikirim ke AI wajib memiliki Decision Snapshot dan evidence evaluasi; tujuan, data classification, kualitas, latency, biaya, failure handling, observability, dan batas keamanan dicatat sebelum perubahan. Secret dan data sensitif tetap tidak boleh masuk ke browser atau evidence.
- Flow kerja agent berada secara kanonis di [Agent & Developer Guidelines](4_AGENT_DEV_GUIDELINES.md#flow-ringkas-enam-tahap), dengan assurance di §2A. Persetujuan plan dan Approval Window digabung untuk pekerjaan rutin sesuai [ADR-025](adr/ADR-025-APPROVAL-WINDOWS-FOR-AGENT-WORK.md) dan [ADR-026](adr/ADR-026-CONCISE-AGENT-DELIVERY-FLOW.md). Apply action, otorisasi backend, dan release decision tetap mengikuti batas tata kelola aplikasi di atas. Rencana arsitektur target operasi otonom didokumentasikan di [Autonomous Agent Operations](5_AUTONOMOUS_AGENT_OPERATIONS.md) sebagai usulan target (_proposed target state, not in force_).
