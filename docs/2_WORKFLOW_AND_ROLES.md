# 2. Workflow & Role Governance — Qlick Hub SSoT

**Status:** Active Single Source of Truth (SSoT)
**Scope:** End-to-End Delivery Flow, Role Responsibilities, Subtask Lifecycle, QA Native Testing, Bug Retesting, and Release Gates.

---

## 1. Alur Kerja Utama (_End-to-End Delivery Workflow_)

Alur kerja Qlick Hub mengintegrasikan seluruh peran dari tahap inisiasi kebutuhan hingga keputusan rilis formal:

```mermaid
sequenceDiagram
    autonumber
    actor Owner as Owner / Admin
    actor PO as Product Owner (PO)
    actor Dev as Developer (FE/BE/Mobile)
    actor QA as QA Engineer

    Note over Owner,PO: Tahap 1: Setup & Perencanaan
    Owner->>PO: Siapkan Workspace & Konfigurasi Anggota
    PO->>PO: Susun Product Brief, Requirement (AC) & Feature Task
    PO->>Dev: Buat & Tugaskan Subtask (Delivery Area)
    PO->>QA: Buat & Tugaskan Subtask QA

    Note over Dev,QA: Tahap 2: Eksekusi & Persiapan Uji
    par Pengembangan Paralel
        Dev->>Dev: Pindahkan Subtask: todo → in_progress → in_review
    and Penyusunan Test Case
        QA->>QA: Buat Draft Test Case & Tautkan Requirement
        QA->>QA: Aktifkan Test Case dalam scope QA Subtask
        QA-->>PO: Notifikasi Test Case siap dijalankan
    end

    Note over Dev,QA: Tahap 3: Eksekusi QA & Retest Loop
    QA->>QA: Jalankan Test Run pada Active Test Case
    alt Pengujian Gagal (Defect Terdeteksi)
        QA->>Dev: Catat First-Class Bug + Evidence Link
        Dev->>Dev: Perbaiki Bug & Tandai 'resolved'
        QA->>QA: Eksekusi Independent Retest & Close Bug
    else Pengujian Berhasil (Pass)
        QA->>QA: Rekam Immutable Test Result (passed)
    end

    Note over PO,QA: Tahap 4: Sign-off & Gerbang Rilis
    QA->>PO: Terbitkan QA Sign-off Form (Jaminan Kualitas)
    PO->>Owner: Evaluasi Snapshot Kesiapan Backend (Pass Rate %, Coverage %)
    PO->>PO: Terbitkan Release Decision (approved / rejected; override beralasan bila gate gagal)
    PO->>Owner: Tutup Parent Feature Task secara eksplisit
```

---

## 2. Matriks Tanggung Jawab & Batasan Peran (_Role Matrix_)

| Peran                   | Tanggung Jawab Utama                                                  | Aksi yang Diizinkan                                                                                                                                                                                                                                                                                            | Batasan Mutlak (_Hard Boundaries_)                                                                                                                                                                                    |
| :---------------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owner / Admin**       | Tata kelola Workspace, konfigurasi anggota, dan persetujuan delivery. | Mengundang anggota, mengatur spesialisasi dev, merencanakan delivery, menerbitkan keputusan rilis yang memenuhi separation of duties, dan menyetujui break-glass QA yang ter-audit.                                                                                                                            | Dilarang menjalankan QA secara normal, memotong evidence gate, menggunakan break-glass tanpa scope/alasan/kedaluwarsa, atau mengubah/menghapus Discussion akun lain.                                                  |
| **Product Owner (PO)**  | Pemilik cakupan fitur, prioritas Requirement, dan keputusan rilis.    | Membuat Folder, Feature Task, Requirement, Subtask, meminta revisi/mengarsipkan Test Case, menerbitkan _Release Decision_, dan berpartisipasi dalam Discussion.                                                                                                                                                | Dilarang menjalankan Test Run, mencatat Result/evidence, membuat Retest Attempt, mengubah status QA Subtask, atau mengubah/menghapus Discussion akun lain.                                                            |
| **Developer (`dev`)**   | Eksekusi teknis subtask sesuai spesialisasi.                          | Mengubah status subtask miliknya (`todo → in_progress → in_review`), memperbaiki Bug, mencatat temuan Bug (`dev_finding`, status `needs_triage`) pada Feature yang boleh dibacanya (ADR-048), mengunggah bukti teknis, dan berpartisipasi dalam Discussion.                                                    | Dilarang merencanakan subtask baru, menutup Bug sendiri tanpa verifikasi QA, mengedit field planning, atau mengubah/menghapus pesan Discussion milik akun lain.                                                       |
| **Support (`support`)** | Menerima dan mencatat keluhan pengguna akhir (ADR-049).               | Mencatat tiket user, mengubah status tiket, dan membaca data pelapor di Workspace-nya. Tidak membuka Task, Feature, bug, test, atau rilis; tidak menjadikan tiket bug (QA/Owner/Admin).                                                                                                                        |
| **QA (`qa`)**           | Menjamin kualitas, verifikasi Requirement, dan mitigasi regresi.      | QA assignee membuat dan mengaktifkan Test Case dalam scope QA Subtask-nya, menjalankan scoped Test Run, menyegel Result/evidence, mencatat Bug, menriase temuan `needs_triage` (ADR-048), melakukan Retest Attempt, mereview subtask Development, mengajukan QA Sign-off, dan berpartisipasi dalam Discussion. | Dilarang mengaktifkan Test Case di luar scope QA Subtask-nya, mengambil keputusan rilis akhir PO, mengambil alih scope QA assignee lain tanpa reassignment/break-glass, atau mengubah/menghapus Discussion akun lain. |

### Kepemilikan Konteks Perencanaan

Product Brief pada root Feature / Story menyimpan konteks, referensi PRD/Figma/spec eksternal, In
Scope, dan Out of Scope sebagai versi persisten. Requirement Workspace menyimpan kebutuhan delivery
yang dapat digunakan ulang, URL sumber yang spesifik, dan Acceptance Criteria stabil. Developer dan
QA membaca kedua konteks tersebut, tetapi hanya Planner (`owner`, `admin`, `po`) yang dapat
memutasinya. Requirement tetap menjadi target coverage Test Case kanonikal. Aturan lengkap berada
pada [ADR-010](adr/ADR-010-PRODUCT-BRIEF-REQUIREMENT-CONTEXT-OWNERSHIP.md).

### Kesiapan Requirement dan Triage Temuan

1. Baseline **Siap Dikerjakan** terbentuk otomatis ketika Product Brief disetujui dan seluruh
   Requirement tertaut aktif serta memiliki Acceptance Criterion aktif; Planner juga dapat
   menetapkannya manual dengan syarat yang sama ([ADR-032](adr/ADR-032-AUTO-READINESS-BASELINE-AND-QA-TEST-CASE-LIFECYCLE.md)). Masukan Development dan QA bersifat
   informatif dan ditautkan bila ada. Requirement `active` saja tidak berarti Feature siap dimulai.
2. Development dan QA dapat memberi masukan atau mencatat temuan, tetapi tidak dapat memutasi
   planning maupun menetapkan readiness. Authorization aksi final tetap ditegakkan backend.
3. Temuan kritis terbuka menghalangi pekerjaan baru. Owner/Admin aktif dapat membuat pengecualian
   darurat dengan scope, alasan, masa berlaku, dan audit append-only; pengecualian tidak menghapus
   temuan.
4. Pelapor mengusulkan klasifikasi penyebab. Product, Engineering, dan QA melakukan triage;
   penyebab bersama dan belum diketahui adalah hasil yang sah. Jika tidak tercapai kesepakatan,
   Owner/Admin mencatat klasifikasi proses dan seluruh pendapat berbeda tetap dipertahankan.
5. Klasifikasi dipakai untuk perbaikan proses, bukan skor atau ranking karyawan. Koreksi berikutnya
   berversi dan merujuk hasil sebelumnya.
6. P1A mengaktifkan pencatatan masukan assignee Development/QA dan baseline append-only pada panel
   Requirement root Feature dalam **mode observasi**. P1B menambahkan Temuan Requirement yang
   terikat ke Requirement dalam cakupan Feature, klarifikasi, posisi triage append-only dari Product,
   Development, dan QA, keputusan konsensus deterministik atau pemutus sengketa Owner/Admin, serta
   riwayat selesai/dibuka kembali oleh Planner. Hasil triage menyimpan posisi yang menjadi dasar dan
   koreksi menjadi versi baru; tidak ada Test Result atau Bug yang dibuat untuk temuan pra-coding.
   Temuan kritis terbuka terlihat sebagai penghalang, tetapi sistem belum menolak pembuatan atau
   dimulainya Subtask. Hard gate tetap menunggu hasil pilot dan slice P1C. Keputusan canonical tercatat pada
   [ADR-013](adr/ADR-013-SDLC-READINESS-TRIAGE-REVIEW-AND-LEGACY-GOVERNANCE.md).

### Koreksi Requirement yang Salah Dibuat

Planner memilih Requirement yang salah pada Task konteks dan menggunakan koreksi massal dengan
konfirmasi `DELETE`. Backend menghapus permanen hanya jika setiap Requirement tidak memiliki link
ke Task/Subtask lain, Test Case legacy/kanonikal, atau Bug. Acceptance Criteria sebagai bagian dari
definisi Requirement ikut dihapus, sedangkan ringkasan koreksi tetap tercatat pada Task Activity.
Batch bersifat all-or-nothing. Jika Requirement sudah menjadi bagian dari delivery, Planner harus
menggunakan status `deprecated` agar traceability dan bukti QA tetap utuh.

### Aturan Discussion Lintas Peran

Semua Project Member aktif dapat membaca, mengirim pesan, membalas, dan menyebut anggota Workspace
pada Discussion Task. Edit dan soft-delete bersifat self-service: hanya akun penulis yang sedang
login dapat memutasi pesannya sendiri. Role tidak pernah memperluas hak ini; Owner dan Admin juga
ditolak ketika mencoba mengedit atau menghapus pesan akun lain. Backend menegakkan batas tersebut,
sementara UI hanya menampilkan aksi pada pesan milik pengguna saat ini.

### Siklus Akhir Workspace

Workspace aktif harus diarsipkan sebelum dapat dihapus permanen. Hanya persisted Owner yang dapat
melakukan kedua aksi. Permanent deletion memerlukan konfirmasi nama persis, menghapus seluruh data
dan attachment Workspace, mempertahankan akun pengguna, serta tidak memiliki jalur undo. Admin,
PO, Developer, dan QA tidak dapat menjalankan permanent deletion.

---

## 3. Spesialisasi Developer & Penugasan Subtask

Sesuai **ADR-002**, peran otorisasi sistem untuk developer tetap satu, yaitu `dev`, tetapi setiap anggota memiliki atribut **Spesialisasi Workspace** (_Workspace Specialty_):

- `frontend` — Antarmuka web, styling, interaksi browser.
- `backend` — API, skema database, integrasi sistem, performa query.
- `mobile` — Aplikasi iOS / Android.
- `fullstack` — Delivery menyeluruh lintas komponen.

[ADR-038](adr/ADR-038-FULLSTACK-ASSIGNMENT-AND-OPEN-CLAIM.md) menegaskan bahwa Fullstack
mendukung Frontend, Backend, Mobile dan Fullstack pada penugasan, kandidat AI, perubahan
spesialisasi dan klaim. Spesialisasi lainnya cocok dengan area persis. Developer tanpa klasifikasi
tetap memakai kompatibilitas assignment lama, tetapi perlu klasifikasi sebelum klaim baru.
Developer/QA mengambil subtask open yang cocok melalui aksi atomik; Owner/Admin/PO hanya
menugaskan, melepas atau mengalihkan. Klaim/lepas/alih mempertahankan status eksekusi dan tidak
melewati gate QA. Bucket “Tersedia untuk diambil” hanya memuat pekerjaan yang cocok dan aktif;
klaim kedua atau versi stale mendapat409. Tidak memberi akses baca umum sebelum klaim.

```mermaid
graph LR
    Subtask["Subtask Delivery Area"] --> AreaMatch{"Validasi Spesialisasi Member"}

    AreaMatch -->|"Area: frontend"| DevFE["Developer: frontend / fullstack"]
    AreaMatch -->|"Area: backend"| DevBE["Developer: backend / fullstack"]
    AreaMatch -->|"Area: mobile"| DevMOB["Developer: mobile / fullstack"]
    AreaMatch -->|"Area: fullstack"| DevFS["Developer: fullstack"]
    AreaMatch -->|"Area: qa"| DevQA["Member Role: qa"]

    classDef valid fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    class DevFE,DevBE,DevMOB,DevFS,DevQA valid;
```

---

## 4. Siklus Hidup Subtask (_Subtask State Machine_)

Root Feature / Story adalah kontainer lintas peran dan tidak menjadi unit penugasan QA. Planner
menugaskan pekerjaan pengujian kepada satu anggota QA melalui Subtask dengan `deliveryArea: qa`.
Pemisahan ini menjaga ownership eksekusi, jadwal, dan histori QA tanpa menjadikan root Feature
seolah-olah dimiliki satu peran.

### A. Subtask Development

```mermaid
stateDiagram-v2
    [*] --> todo: Dibuat oleh Planner (PO/Admin)

    todo --> in_progress: Developer mulai mengerjakan
    in_progress --> in_review: Developer submit review

    in_review --> changes_requested: QA / Reviewer menemukan revisi
    changes_requested --> in_progress: Developer memperbaiki revisi

    in_review --> done: QA / Reviewer memverifikasi & lolos review
    done --> [*]
```

### B. Subtask QA

```mermaid
stateDiagram-v2
    [*] --> todo: Dibuat dan ditugaskan oleh Planner
    todo --> in_progress: QA assignee mulai menguji
    in_progress --> done: QA assignee menyelesaikan eksekusi
    done --> in_progress: QA assignee membuka ulang dengan alasan
    in_review --> in_progress: Pemulihan status legacy
    in_review --> done: Pemulihan status legacy
```

Status `done` pada Subtask QA menyatakan pekerjaan eksekusi QA yang ditugaskan telah selesai. Status
ini bukan QA Sign-off dan tidak memberikan keputusan rilis; QA Sign-off serta keputusan rilis tetap
mengikuti gerbang pada §7. Status `in_review` tidak digunakan pada eksekusi QA baru karena akan
membuat QA mereview pekerjaannya sendiri. Transisi dari `in_review` hanya dipertahankan untuk
memulihkan record lama.

### Otoritas Eksekusi QA dan Break-glass

Kebijakan target ADR-014 menetapkan QA assignee sebagai satu-satunya pelaksana normal untuk QA
Subtask, Test Run, Result/evidence, Bug triage, Retest Attempt, dan QA Sign-off pada scope-nya.
PO tidak dapat mengubah status QA Subtask. Owner/Admin dapat membaca, mengelola penugasan, dan
mengambil keputusan rilis sesuai separation of duties, tetapi tidak memiliki fallback eksekusi QA
berbasis role.

Keadaan darurat menggunakan break-glass yang secara eksplisit mengikat Workspace, Feature, QA
Subtask/Test Cycle, executor, daftar aksi, alasan, penerbit, masa berlaku, dan satu kali pemakaian.
Untuk risiko Critical, approver dan executor berbeda; executor tidak dapat menandatangani QA atau
membuat keputusan rilis untuk kandidat yang sama. Approval, pemakaian, pembatalan, dan notifikasi
bersifat append-only. Enforcement backend dan UI mengikuti slice S1; sebelum itu implementation
legacy tetap transitional dan tidak boleh diklaim telah memenuhi kebijakan ini.

### Aturan Transisi Subtask

1. **Developer Flow**: Developer menggerakkan subtask dari `todo → in_progress → in_review`.
2. **QA Execution Flow**: Hanya QA assignee yang menjalankan Subtask QA melalui `todo → in_progress → done`. Membuka ulang `done → in_progress` wajib menyertakan alasan audit. Owner/Admin memerlukan break-glass yang valid; PO selalu ditolak.
3. **Review Independen**: QA yang memegang Subtask QA di Feature itu, atau Planner, mereview Subtask Development pada `in_review` (`AUTH-021`). QA lain ditolak; bila QA-nya berhalangan, Planner mengalihkan Subtask QA itu dulu. Jika belum lolos, status dialihkan ke `changes_requested`; Subtask QA tidak memakai self-review.
   Kerjaan Developer hanya menjadi `done` atau `changes_requested` dari `in_review`, juga oleh Planner, dan Subtask baru tidak bisa dibuat langsung pada status itu (`FLOW-014`).
4. **Proteksi Field Perencanaan**: Field estimasi poin, tanggal target rilis, dan tautan Requirement hanya dapat diubah oleh Planner (`owner`, `admin`, `po`).
5. **Kelengkapan Timeline Task dan Subtask**: Jadwal boleh tidak ditentukan dengan mengosongkan `startDate` dan `dueDate`. Jika jadwal ditentukan, kedua tanggal wajib diisi dan `startDate` tidak boleh melewati `dueDate`. Aturan ini berlaku saat pembuatan maupun perubahan Task dan Subtask serta ditegakkan kembali oleh backend dan database.
6. **Batas Evidence Gate**: Sampai Test Run memiliki scope Feature yang eksplisit, penyelesaian Subtask QA belum boleh diklaim sebagai bukti readiness. Readiness tetap dihitung backend melalui §7; pemasangan evidence gate pada transisi Subtask QA dilakukan setelah scope Test Run tidak dapat bercampur antar-Feature.
7. **Pelaksana** (`FLOW-014`): Subtask QA hanya diberikan ke anggota QA. Pelaksana Subtask yang `done` atau `canceled` tidak bisa diganti sampai Subtask-nya dibuka kembali, lewat jalur mana pun.
8. **Peran anggota** (`AUTH-022`): peran tidak bisa diubah selama orangnya memegang Task atau Bug yang belum selesai; alihkan dulu.

### Jadwal Subtask dalam Feature

`DOMAIN-005`, [ADR-042](adr/ADR-042-SUBTASK-SCHEDULE-WITHIN-FEATURE.md): subtask aktif yang
terjadwal harus berada di dalam rentang Feature terjadwal (batas inklusif). Perubahan tanggal
Feature yang menyisakan subtask aktif di luar rentang ditolak 409 dengan nama/jadwal child;
create/edit tanggal subtask di luar rentang ditolak 400 dengan rentang Feature. Semua perubahan
terkait di-rollback tanpa audit sukses pada penolakan; semua writer termasuk sinkronisasi Plan
memakai invariant yang sama. Feature tanpa jadwal tidak membatasi child; child tanpa jadwal
boleh tetap tanpa jadwal. Subtask done/canceled diabaikan. Membuka kembali terminal menjadi aktif
dengan jadwal di luar parent ditolak sampai Planner memperbaiki jadwalnya.

Data lama tidak diubah massal: server memberi penanda keluar rentang. Edit non-tanggal tetap
boleh sesuai policy; saat tanggal diubah, hasil harus valid penuh (tidak cukup hanya memperbaiki
sebagian). Tidak ada auto-shift atau perubahan izin planning. Aturan workload advisory FLOW-007
berbeda dari invariant containment ini dan tetap tidak memblokir assignment.

### Deteksi Konflik Penugasan dan Kapasitas Tim

- Ketika Planner (`owner`, `admin`, `po`) merencanakan atau mengubah Subtask dan memilih pelaksana serta tanggal mulai dan tenggat yang valid, backend mengevaluasi irisan jadwal terhadap subtask aktif pelaksana tersebut (`FLOW-007`).
- Perhitungan irisan bersifat inklusif: `existing.startDate <= candidate.dueDate && existing.dueDate >= candidate.startDate`.
- Subtask berstatus `done` dan `canceled` diabaikan. Subtask aktif tanpa jadwal dilaporkan sebagai "beban aktif tanpa jadwal; irisan waktu tidak dapat dinilai" dan tidak dihitung sebagai irisan tanggal.
- Peringatan bersifat **murni advisory**: form dan API tidak pernah memblokir penugasan, tidak melakukan auto-reassign, dan tidak menurunkan prioritas.
- Subtask dari Workspace lain disamarkan secara ketat (`AUTH-011`) kecuali jika aktor terbukti memiliki membership aktif di Workspace asal. Kebijakan ini diatur dalam [ADR-024](adr/ADR-024-WORKLOAD-CONFLICT-AND-CROSS-WORKSPACE-PRIVACY-BOUNDARY.md).

### Kalender Kerja Workspace

Setiap Workspace punya kalender kerja: zona waktu IANA (default `Asia/Jakarta`), hari kerja dalam nomor
hari ISO (1 = Senin … 7 = Minggu; default Senin–Jumat), dan daftar hari libur bertanggal. Perhitungan
"hari ini", keterlambatan, dan jumlah hari kerja yang tersedia untuk sebuah task memakai kalender
Workspace task itu, dihitung di backend; hari libur dan hari di luar hari kerja tidak dihitung. Semua
anggota dapat membaca kalender; hanya Owner/Admin yang dapat mengubahnya, dan Workspace yang
diarsipkan bersifat hanya-baca. Dasar keputusan: ADR-044.

### Effort Subtask

Setiap Subtask dapat diberi effort ukuran kaos: XS = 1, S = 2, M = 3, L = 5, XL = 8 poin. Skala dan
poinnya hanya didefinisikan di `packages/contracts` sehingga sama di semua Workspace dan dapat
dijumlahkan lintas Workspace. Effort adalah field perencanaan: hanya Owner/Admin/PO yang dapat
mengisi atau mengubahnya, dan perubahan tercatat di riwayat Subtask. Subtask baru yang dibuat dengan
jadwal lengkap wajib memiliki effort; Subtask lama tanpa effort tetap sah, ditampilkan sebagai
"beban belum diukur", dan tidak pernah diisi otomatis. Effort hanya berlaku untuk Subtask, bukan
Feature. Dasar keputusan: ADR-044.

### Kapasitas dan Cuti

Setiap orang punya satu kapasitas per minggu dalam poin effort yang berlaku di semua Workspace.
Nilai efektifnya: kapasitas yang diatur orang itu sendiri; bila belum diatur, default terkecil dari
Workspace aktif (tidak diarsipkan) tempat ia menjadi anggota; bila tidak ada, 15 poin. Owner/Admin
mengatur default Workspace (1–200 poin) di kalender kerja. Cuti disimpan hanya sebagai rentang
tanggal tanpa alasan; rentang cuti milik orang yang sama tidak boleh bertumpuk. Hari cuti dan hari
libur tidak dihitung sebagai hari kerja saat menghitung beban. Dasar keputusan: ADR-044.

### Laporan Saya

Setiap orang melihat kerjaannya sendiri lintas Workspace aktif yang tidak diarsipkan: Subtask yang
ditugaskan kepadanya, ditambah semua Feature di Workspace tempat ia Owner/Admin/PO (kecuali wadah
"Perbaikan production"). Kerjaan yang dibatalkan tidak dihitung. Setiap kerjaan masuk tepat satu kategori,
dihitung di backend dengan kalender Workspace kerjaan itu: Selesai tepat waktu, Selesai telat, Telat
(belum selesai dan tenggat sudah lewat), Berisiko (belum telat dan: sisa ≤2 hari kerja dengan status
To do, ≥70% hari kerja terpakai dengan status To do, atau ada hambatan terbuka), Menunggu orang lain,
Sesuai jadwal, dan Tanpa jadwal (termasuk kerjaan selesai yang tanggal selesainya tidak tercatat).

- **Developer** dinilai dari kirim terakhir ke QA (perpindahan terakhir ke `in_review`), bukan dari
  tanggal QA menyetujui. Selama direview, Subtask itu Menunggu orang lain. Tanpa catatan kirim, dinilai
  dari tanggal selesai dan alasannya ditampilkan.
- **QA** Menunggu orang lain selama Subtask Developer yang ia uji belum semua dikirim, kecuali ada
  hambatan terbuka. Setelah semua dikirim, tenggatnya berlaku lagi.
- **Feature** juga Berisiko bila ada Subtask telat, terhambat, atau belum dimulai menjelang tenggat, atau
  ada bug critical/high terbuka.

Laporan menampilkan satu bagian per jenis kerjaan: Developer, QA, dan Feature untuk Owner/Admin/PO; orang
dengan dua jenis kerjaan mendapat dua bagian. Setiap kerjaan terbuka ada di tepat satu daftar: Giliran
kamu atau Menunggu orang lain. Pertanyaan yang belum dijawab adalah giliran orang yang disebut; tanpa
sebutan, pelaksana task; bila penanya sendiri pelaksananya atau task belum punya pelaksana, Owner/Admin/PO.
Keputusan Owner/Admin/PO sama dengan antrean Tugas Saya. QA hanya melihat Feature tempat ia memegang
Subtask QA, beserta hal pertama yang menahan sign-off menurut gate penyelesaian QA. Support belum punya
bagian. Dasar keputusan: ADR-055.

Menu Laporan Saya tampil untuk PO, Developer, dan QA. Owner/Admin memantau tim lewat Leader Hub, jadi menu
itu tampil bagi mereka hanya bila mereka punya Subtask yang belum selesai atau menjadi PO, Developer, atau
QA di Workspace aktif lain.

Mulai hari ini, beban = poin effort yang belum selesai dibagi kapasitas yang tersisa:

- kapasitas harian = kapasitas mingguan ÷ hari kerja orang itu; hari libur Workspace dan hari cuti
  sama-sama mengurangi kapasitas;
- Subtask yang selesai, dibatalkan, atau sudah dikirim ke QA tidak dihitung;
- Subtask yang belum dimulai membagi poin penuhnya sampai tenggat; yang sedang dikerjakan dihitung menurut
  sisa hari di jadwalnya; yang lewat tenggat dihitung penuh di sisa minggu ini;
- Subtask QA yang masih menunggu Developer tidak dihitung minggu ini dan disebut jumlahnya;
- Subtask yang jadwalnya hanya jatuh di hari libur atau cuti dipindahkan ke hari kerja terdekat, tidak
  dihilangkan; yang tanpa effort ditampilkan sebagai "beban belum diukur", tidak dihitung nol;
- bug tidak menambah beban, dan Subtask Developer yang dikembalikan QA adalah perbaikan: disebut
  jumlahnya, tidak dihitung.

Di atas 100% berarti melebihi kapasitas, beserta kerjaan penyebabnya. Hari sebelum hari ini menampilkan
rencana, karena sisa kerjaan di masa lalu tidak tercatat. Kewajaran waktu dinilai per kerjaan: hari
kerja yang direncanakan dibanding median hari kerja nyata Subtask dengan effort yang sama di Workspace
yang sama (90 hari terakhir, minimal 5 Subtask selesai yang tercatat mulai dikerjakan); di bawah 0,7×
Terlalu ketat, di atas 1,5× Longgar, selain itu Wajar, atau Data belum cukup. Median hanya angka
gabungan dan tidak menyebut siapa yang mengerjakan. Laporan tidak pernah membandingkan orang.
Dasar keputusan: ADR-044, ADR-055, dan ADR-056.

### Hambatan pada Task

Hambatan dicatat sebagai record terpisah pada task, bukan sebagai status: kategori (menunggu
klarifikasi, dependency, review, lingkungan/infra, akses, pihak eksternal, lainnya), deskripsi, dan PIC
yang harus bertindak. Siapa pun yang boleh membaca task (`AUTH-013`) dapat membaca dan membuka hambatan;
PIC harus anggota aktif Workspace dan menerima notifikasi. Hambatan hanya dapat ditutup oleh
pembukanya, PIC-nya, atau Owner/Admin/PO. Membuka dan menutup hambatan tercatat di riwayat task dan
tidak pernah mengubah status task, gate QA, atau gate rilis. Dasar keputusan: ADR-045.

### Kesehatan Feature untuk Leader

Leader Hub menghitung tahap setiap Feature aktif dan kesehatannya di backend, untuk Workspace tempat
aktor menjadi Owner atau Admin. Tahap: Plan, PRD, Task (status Feature Spec), Dev (masih ada Subtask
Development yang belum dikirim review), Review, QA (semua Subtask Development selesai, belum ada QA
sign-off yang disetujui), Rilis (sign-off disetujui, belum ada keputusan rilis disetujui), lalu
Verifikasi Prod dan Monitoring yang belum dilacak dan tidak pernah dianggap selesai. Kesehatan:
_Terhambat_ bila ada hambatan terbuka atau Feature melewati batas hari tahapnya; _Berisiko_ bila ada
Subtask telat, belum dimulai dengan sisa ≤2 hari kerja, diminta perbaikan ≥2 kali, belum punya
pelaksana/jadwal/effort, pelaksananya melebihi kapasitas minggu ini, atau ada bug critical/high
terbuka sejak tahap QA; selain itu _Aman_. Subtask yang lewat atau mendekati tenggat karena menunggu orang
lain tetap membuat Feature Berisiko, tetapi alasannya menyebut yang ditunggu ("menunggu review QA" atau
"menunggu Developer"), bukan telat. Setiap status membawa alasan yang menunjuk task, hambatan,
atau bug. Semua aksi bersifat saran; tidak ada perubahan otomatis. Dasar keputusan: ADR-045.

Persentase tepat waktu di Laporan tim dan Alur & Kualitas memakai aturan Laporan Saya (ADR-055): Developer dari
kirim terakhir ke QA, QA dari tanggal selesai. Angkanya per kelompok Developer dan QA, tidak pernah per orang,
dan periode lalu dihitung dengan cara yang sama.

Beban tim di Leader Hub memakai aturan beban Laporan Saya (ADR-056) untuk minggu berjalan: per anggota
= poin yang belum selesai dari semua Workspace aktifnya ÷ kapasitas yang tersisa minggu itu, dan per
spesialisasi = gabungan poin ÷ gabungan kapasitas anggotanya. Minggu berjalan adalah minggu yang memuat hari
kerja berikutnya, jadi pada akhir pekan yang tampil adalah minggu kerja berikutnya. Minggu yang sudah lewat
menampilkan rencananya. Aturan lama "≥3 Subtask aktif" tidak dipakai lagi untuk menilai beban. Leader hanya melihat
persentase dan jumlah; nama Workspace dan judul kerjaan dari Workspace yang tidak ia pimpin tidak ditampilkan.

Setiap orang mendapat satu label dengan alasannya:

- _Perlu dibantu_: beban di atas 100%, atau ada yang menunggu lebih dari 2 hari kerja, yaitu bug Critical atau
  Major, Subtask yang dikembalikan QA, review, atau retest;
- _Cuti_: semua hari kerja yang tersisa minggu itu cuti;
- _Penuh_: di atas batas aman, 80% untuk Developer dan 60% untuk QA; sisanya ruang untuk perbaikan, review, dan
  retest;
- _Aman_: selain itu.

Perbaikan (bug dan Subtask yang dikembalikan) dan antrean review serta retest ditampilkan sebagai jumlah dan umur
tertua, tidak pernah dijumlahkan dengan persen, dan isinya sama dengan Tugas Saya dan Laporan Saya orang itu. Label
menunjukkan kebutuhan bantuan, bukan nilai kinerja: tidak ada skor, peringkat, atau pemindahan kerjaan otomatis.
Dasar keputusan: ADR-056.

### Definisi Putaran Review dan Pengembalian

- Satu putaran review dimiliki oleh satu Development Subtask, satu jenis review, dan satu baseline.
  Review teknis dan review QA dicatat sebagai jenis berbeda; Subtask QA tetap mengikuti lifecycle
  eksekusi pada bagian B dan bukan unit pengembalian Dev.
- Outcome kembali dihitung sekali pada putaran Development Subtask. Root Feature tidak dihitung lagi.
- Perubahan baseline atau scope material ketika review berjalan menutup putaran lama sebagai
  `superseded` dengan alasan, bukan otomatis sebagai kegagalan Development. Handoff berikutnya
  memulai putaran baru terhadap baseline baru.
- Field Task `reviewedBy` dan `reviewNotes` yang ada tetap merupakan keadaan terbaru, bukan sumber
  lengkap analitik historis. Event putaran append-only ditambahkan pada P2 sebelum metrik diaktifkan.
- Keputusan lengkap tercatat pada
  [ADR-013](adr/ADR-013-SDLC-READINESS-TRIAGE-REVIEW-AND-LEGACY-GOVERNANCE.md).

---

## 5. Manajemen Pengujian Native QA (_QA Test Management_)

### A. Siklus Hidup Test Case

```mermaid
stateDiagram-v2
    [*] --> active: QA assignee membuat dari QA Subtask-nya (scope terbukti)
    [*] --> draft: QA menyusun Test Case & memetakan Requirement
    draft --> active: QA assignee mengaktifkan dalam scope QA Subtask
    draft --> in_review: QA meminta konsultasi PO (opsional)
    in_review --> active: PO / Admin / Owner mengaktifkan
    in_review --> draft: PO / Admin / Owner meminta revisi
    active --> draft: PO / Admin / Owner meminta revisi
    active --> archived: Test Case usang / tidak lagi relevan
    archived --> [*]
    draft --> [*]: dihapus (belum pernah dijalankan)
    active --> [*]: dihapus (belum pernah dijalankan)
```

- QA tidak perlu mengetik nomor saat membuat Test Case native. Backend mengalokasikan nomor
  `TC-xxxx` per Workspace ketika draf disimpan; nomor yang sudah terbit ditampilkan hanya-baca pada
  form edit. Referensi eksplisit tetap tersedia untuk integrasi dan spreadsheet lama.
- Jenis skenario terdiri dari `positive` (alur utama), `negative` (kegagalan/penolakan), dan `edge`
  (kondisi batas). Jenis skenario tidak mengubah lifecycle maupun kewenangan penerbitan Test Case.
- `in_review` adalah konsultasi PO opsional, bukan gerbang sebelum QA dapat menjalankan Test Case.
  Draf hanya dapat diaktifkan bila sudah memetakan minimal satu Acceptance Criterion ([ADR-057](adr/ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md));
  AC dipilih selama masih draf dan terkunci setelah aktif.
  QA assignee mengaktifkan draf hanya bila seluruh Requirement Test Case berada pada root Feature
  QA Subtask yang ditugaskan kepadanya. Aktivasi mencatat audit dan mengirim notifikasi persisten ke
  PO; backend menolak scope legacy atau scope yang tidak dapat dibuktikan.
- Setiap Test Case baru berstatus draf, dari form, impor, API, maupun MCP
  ([ADR-058](adr/ADR-058-QA-ONLY-TEST-CASE-IMPORT.md)). Bila dibuat dari QA Subtask yang scope-nya tidak
  terbukti, pembuatan ditolak dengan syarat yang kurang.
- Pembuat QA atau PO/Admin/Owner dapat menghapus Test Case yang belum pernah memiliki Test Run;
  penghapusan dicatat di activity Feature. Test Case yang pernah dijalankan hanya dapat diarsipkan.
- QA assignee dapat mengedit Test Case `active` dalam scope QA Subtask-nya. Versi yang belum pernah
  dijalankan diubah di tempat (penulis dan penerbit tetap); versi yang sudah dijalankan menghasilkan
  revisi baru, dan Result lama tidak lagi memenuhi gate penyelesaian QA sampai diuji ulang.
- Test Case baru akan memiliki revisi immutable. QA assignee mengubah draf; aktivasi membekukan
  versi yang dipakai Run. Revisi berikutnya tidak mengubah langkah, expected result, data uji, atau
  mapping Acceptance Criterion pada Run historis.
- Mapping Requirement tetap dipertahankan untuk ringkasan kompatibilitas. Release coverage menilai
  Acceptance Criterion `active` dalam baseline Feature: setiap AC harus memiliki Test Case version
  aktif dan Result lulus pada Test Cycle/kandidat yang sama. Pengecualian scope wajib berversi dan
  beralasan; tidak boleh mengubah denominator secara diam-diam.

### B. Hasil Uji yang Imutabel (_Immutable Test Results_)

- Setiap eksekusi menghasilkan record `TestResult` yang append-only dengan status: `passed`, `failed`, `blocked`, atau `skipped`.
- Hasil uji historis **tidak pernah ditimpa** (_never overwritten_), sehingga rekam jejak regresi terjaga utuh.
- Result `passed`, `failed`, dan `blocked` wajib memiliki setidaknya satu image/video evidence
  yang dapat dibuka melalui preview terautentikasi atau HTTPS provider yang diizinkan. `skipped`
  wajib memiliki alasan dan tidak pernah dihitung sebagai `passed`.
- Finalisasi Result menyegel Evidence Manifest yang memuat attachment/link, provenance, actor,
  waktu, media kind, dan availability. Evidence tambahan hanya dapat dibuat sebagai supplement
  append-only dengan alasan; tidak boleh mengubah proof asal secara diam-diam.
- Setiap Run baru akan menyimpan root Feature, QA Subtask, Test Cycle/kandidat, versi Test Case,
  baseline, build, dan environment. Record lama tanpa scope ini berstatus legacy/unverified dan
  tidak dapat memenuhi evidence gate baru tanpa bukti deterministik.
- **Kesiapan Developer per Requirement (`QA-010`, ADR-041).** Run baru hanya dibuat bila setiap
  subtask Developer (non-QA, tidak dibatalkan) yang menerapkan salah satu Requirement subtask QA
  berstatus `in_review` atau `done`; tanpa tautan Requirement, seluruh subtask Developer Feature
  dihitung. API menolak dengan `409`; halaman QA dan Tugas Saya hanya menampilkan statusnya.
- **Satu siklus terbuka per subtask QA.** Siklus uji baru menandai siklus `planned`/`in_progress`
  lama milik subtask QA yang sama sebagai `superseded`; hasilnya tetap menjadi riwayat.
- **Menutup eksekusi QA.** Setelah gerbang penyelesaian QA terpenuhi, QA yang ditugaskan
  menyetujui subtask Developer `in_review` yang sudah diujinya (`in_review → done`), lalu
  menyelesaikan subtask QA; QA Sign-off mengikuti §7.

### C. Alur Wizard Impor Spreadsheet (CSV / XLSX)

Hanya QA yang mengimpor ([ADR-058](adr/ADR-058-QA-ONLY-TEST-CASE-IMPORT.md)). Baris baru masuk sebagai draf.
Mode perbarui memakai aturan halaman ubah: Test Case yang sudah dijalankan mendapat revisi baru dan perlu
diuji ulang, sel kosong tidak mengubah isi, dan baris yang isinya sama dilewati.

```mermaid
graph TD
    Upload["1. Upload Spreadsheet File (CSV / XLSX)"] --> Parse["2. Client/Server Parsing & Schema Check"]
    Parse --> HeaderMap["3. Header Mapping: Petakan Kolom Spreadsheet ke Field Test Case"]
    HeaderMap --> DryRun["4. Server Dry-Run & Validation Preview"]
    DryRun --> ValidationDecision{"Validasi Sukses?"}

    ValidationDecision -- "Gagal (Row Errors)" --> DownloadReport["Download Error Report & Perbaiki"]
    DownloadReport --> Upload

    ValidationDecision -- "Lolos" --> Commit["5. Commit Transactional Intake (create_only default)"]
    Commit --> DoneIntake["Test Cases Tersimpan di Database"]

    classDef step fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef success fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef fail fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;

    class Upload,Parse,HeaderMap,DryRun step;
    class Commit,DoneIntake success;
    class DownloadReport fail;
```

Kolom nomor Test Case pada spreadsheet bersifat opsional. Baris kosong memperoleh nomor otomatis
saat commit; `scenario_kind` menerima `positive`, `negative`, atau `edge`.

---

## 6. Siklus Defek & Retest (_Bug & Retest Lifecycle_)

```mermaid
graph TD
    TestFail["Test Result: Failed"] --> LogBug["QA: Log First-Class Bug + Evidence Link"]
    LogBug --> BugSeverity{"Tingkat Keparahan?"}

    BugSeverity -- "Critical / High" --> AlertPlanner["Notifikasi Langsung ke PO & Admin"]
    BugSeverity -- "Medium / Low" --> QueueBug["Tercatat pada Task Hub / Bug List"]

    AlertPlanner --> AssignFix["Assigned Developer: in_progress"]
    QueueBug --> AssignFix

    AssignFix --> DevResolve["Developer: Selesaikan Perbaikan & Mark 'resolved'"]
    DevResolve --> IndependentRetest["QA: Independent Retest Execution"]

    IndependentRetest --> RetestDecision{"Retest Lolos?"}
    RetestDecision -- "Ya (Pass)" --> CloseBug["Bug Status API: verified"]
    RetestDecision -- "Tidak (Fail)" --> ReopenBug["Kembali ke Developer: in_progress"]
    ReopenBug --> AssignFix

    classDef start fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;
    classDef action fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef done fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;

    class TestFail,LogBug start;
    class AssignFix,DevResolve,IndependentRetest,ReopenBug action;
    class CloseBug done;
```

**Asal Bug dan triase (ADR-048, `QA-011`).** Setiap Bug menyimpan `source`: `qa_test` (alur QA di
atas), `production`, `user_ticket`, atau `dev_finding`. Developer yang boleh membaca Feature (`AUTH-013`)
hanya boleh mencatat `dev_finding`; server menyimpannya berstatus `needs_triage` tanpa wajib Requirement
atau assignee. QA, Owner, atau Admin menriase: terima menjadi `open` (severity final, assignee
Developer, Requirement wajib untuk `dev_finding`/`qa_test`) atau tolak menjadi `rejected` (`duplicate`
dengan bug asal di Feature yang sama, atau `not_a_bug` dengan alasan). Bug `needs_triage` tidak masuk
antrean perbaikan atau retest, tetapi tetap menahan gate `unverified_bugs`; bug `rejected` tidak
dihitung. Bug `production` boleh merujuk keputusan rilis approved yang tidak dibatalkan pada Feature
yang sama (`release_id`).

Hasil retest kontekstual dan Retest Attempt-nya (Bug `verified` atau `reopened`) disimpan dalam satu
transaksi (ADR-041), sehingga retest tidak dapat tertinggal setengah jadi. Hanya QA yang ditugaskan
pada subtask QA asal Bug yang dapat memulai retest.

**Bug tanpa Test Run asal ([ADR-059](adr/ADR-059-BUG-VERIFICATION-WITHOUT-TEST-RESULT.md), berlaku sejak
BUG-VERIFY-WITH-EVIDENCE P1 rilis).** Temuan Developer, bug production, bug dari tiket, dan bug yang dicatat
tanpa Test Run diverifikasi QA lewat Bug Verification: hasil, environment, dan minimal satu gambar atau video
yang tersegel. Yang berhak adalah QA yang ditugaskan di Feature itu; bila Feature tidak punya QA Subtask yang
ditugaskan, QA mana pun di Workspace. Jalur ini tidak membuat atau mengganti siklus uji, dan tindak lanjut bug
production (`QA-012`) tetap wajib lengkap sebelum `verified`.

Setiap Bug menampilkan timeline tanpa menyalin ulang blob evidence: Result asal → evidence triage →
Resolution Event Developer → Retest Attempt 1..n. Retest Attempt wajib menunjuk Result baru dalam
scope/kandidat yang sama atau cycle pengganti yang sah, beserta Evidence Manifest; untuk Bug tanpa Test Run
asal, Retest Attempt menunjuk Bug Verification. Result `passed`
membuat outcome `verified`; `failed` atau `blocked` membuat `reopened`; `skipped` tidak dapat
menutup Bug. Pembuatan attempt dan perubahan status terjadi dalam satu transaksi sehingga Developer
tidak pernah dapat menutup Bug sendiri atau QA tidak dapat memverifikasi tanpa bukti retest.

---

## 7. Gerbang Kesiapan & Keputusan Rilis (_Release Readiness Gate_)

```mermaid
graph TD
    subgraph DataDerivation["1. Backend Readiness Derivation"]
        ReqCoverage["Acceptance-Criterion Coverage (% teruji)"]
        TestPassRate["Test Pass Rate (% sukses)"]
        OpenBugs["Zero Unverified Bugs (all severities) + Retest Evidence"]
        Evidence["Sealed, previewable Evidence Manifest"]
        ReqCoverage --> Calc["Backend Derived Readiness Snapshot"]
        TestPassRate --> Calc
        OpenBugs --> Calc
        Evidence --> Calc
    end

    subgraph QASignoffBlock["2. QA Formal Sign-off"]
        Calc --> QAEval{"Kualitas Memenuhi Syarat?"}
        QAEval -- "Ya" --> QASubmit["QA Menerbitkan QA Sign-off"]
        QAEval -- "Tidak" --> QABlock["QA Menolak / Catat Rekomendasi Blokir"]
    end

    subgraph PODecisionBlock["3. PO Release Decision"]
        QASubmit --> POAction{"PO Release Decision"}
        POAction -->|"Approved"| RelApproved["Status: Approved for Production Deployment"]
        POAction -->|"Approved + override reason"| RelOverride["Status API: approved; failed gates retained"]
        POAction -->|"Rejected"| RelRejected["Status: Rejected (Remediation Needed)"]
    end

    RelApproved --> CloseParentTask["Planner Menutup Parent Feature Task"]
    RelOverride --> CloseParentTask

    classDef pass fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef warn fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef fail fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;

    class RelApproved,CloseParentTask pass;
    class RelOverride warn;
    class RelRejected,QABlock fail;
```

QA assignee pemilik Test Cycle aktif boleh mencatat Sign-off `rejected` selama QA Subtask
`in_progress` atau `done`, dengan catatan wajib, tanpa menunggu gate bukti lulus; status Subtask
tidak berubah. Sign-off `approved` tetap mensyaratkan Subtask `done` dan gate bukti lulus. Release
Decision `rejected` tidak menjalankan gate bukti, sedangkan `approved` (termasuk override) wajib
lulus gate bukti ([ADR-031](adr/ADR-031-QA-REJECTION-AND-UNVERIFIED-BUG-GATE.md)).

Kontrak aktif hanya memiliki outcome `approved` dan `rejected`. Persetujuan ketika readiness gate
gagal tetap disimpan sebagai `approved` dengan `overrideReason`; snapshot gate yang gagal tidak
dihapus. `Conditional` bukan enum API aktif. Setelah S5, QA completion, Sign-off, dan Release
Decision wajib merujuk snapshot Test Cycle/kandidat yang sama. Override bisnis dapat mempertahankan
failed gate, tetapi tidak dapat melewati scope, evidence manifest, Retest Attempt, atau separation
of duties. Implementasi kontrak/migrasi dan enforcement bertahap mengikuti ADR-014.

### Data Legacy dan Awal Pengukuran

- Baseline, reviewer, penyebab, build, kandidat, atau deployment lama hanya boleh diisi ulang jika
  bukti persisten menentukan nilainya secara deterministik. Nilai ambigu tetap belum terverifikasi
  atau tidak tersedia.
- Pencatatan baru dimulai melalui pilot/observation mode untuk Feature baru. Pekerjaan aktif mendapat
  jalur remediasi; hard enforcement baru dapat diaktifkan setelah Product, Engineering, dan QA
  meninjau kelengkapan data.
- Setiap metrik wajib menyertakan periode/kohor, versi definisi, denominator atau ukuran sampel,
  pengecualian, dan status kelengkapan. Denominator nol menghasilkan tidak tersedia, bukan nol.
- Durasi pilot, ambang sampel, retensi, dan akses analitik individu tetap merupakan keputusan K4/K9.
  Aturan lengkap tercatat pada
  [ADR-013](adr/ADR-013-SDLC-READINESS-TRIAGE-REVIEW-AND-LEGACY-GOVERNANCE.md).
