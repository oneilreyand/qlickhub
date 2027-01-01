# 4. Agent & Developer Guidelines — Qlick Hub SSoT

**Status:** Active Single Source of Truth (SSoT)  
**Scope:** Operating Guide for AI Agents and Developers, Definition of Done, Test Evidence & PostgreSQL Policy, and Reporting Standards.

---

## 1. Hirarki Kebenaran (_Source of Truth Hierarchy_)

Every contributor and AI agent starts at
[`0_PRODUCT_KNOWLEDGE_MAP.md`](0_PRODUCT_KNOWLEDGE_MAP.md) to select the applicable sources. The
map and [`POLICY_REGISTRY.md`](POLICY_REGISTRY.md) are navigation/index layers; they do not change
the precedence below.

> [!NOTE]
> Rencana arsitektur target operasi otonom didokumentasikan di [`5_AUTONOMOUS_AGENT_OPERATIONS.md`](5_AUTONOMOUS_AGENT_OPERATIONS.md) dengan status _proposed target state_ (belum berlaku). Selama belum ada ADR aktivasi terpisah, pedoman Approval Window pada dokumen ini tetap berlaku penuh.

```mermaid
graph LR
    User["1. Instruksi Langsung Pengguna"] --> Security["2. Batasan Keamanan (Security Constraints)"]
    Security --> Architecture["3. SSoT Architecture & Workflow\n(1_ARCHITECTURE.md & 2_WORKFLOW.md)"]
    Architecture --> UI["4. SSoT UI Design System\n(3_UI_ATOMIC_DESIGN_SYSTEM.md)"]
    UI --> Guidelines["5. SSoT Agent Dev Guidelines\n(4_AGENT_DEV_GUIDELINES.md)"]
    Guidelines --> Backlog["6. Active Backlog\n(TODO.md)"]

    classDef c1 fill:#FFE4E6,stroke:#E11D48,stroke-width:2px,color:#881337;
    classDef c2 fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;
    classDef c3 fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef c4 fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef c5 fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef c6 fill:#F1F5F9,stroke:#64748B,stroke-width:2px,color:#334155;

    class User c1;
    class Security c2;
    class Architecture c3;
    class UI c4;
    class Guidelines c5;
    class Backlog c6;
```

---

### Documentation Governance Gate

1. Cite stable Policy IDs when a Feature Card, plan, test, or report crosses a policy boundary.
2. Change policy through an ADR and the affected canonical SSoT before changing implementation.
3. Use the [Feature folder template](features/_template/README.md) for cross-role or cross-layer
   feature knowledge. The legacy [`features/FEATURE_TEMPLATE.md`](features/FEATURE_TEMPLATE.md)
   remains available only for small cards and compatibility during approved migration.
4. Treat shared contracts as the executable interface boundary; do not restate their field shapes
   in multiple documents.
5. Treat reports as observed evidence, never as a source of new product policy.
6. Run `npm run docs:check`; `npm run validate` and CI enforce this structural gate.
7. Stop and surface conflicts between policy, contracts, implementation, and evidence.
8. Never include values from `.env` or another secret store in documentation or evidence.
9. A folder Feature Card keeps one canonical `README.md` with the required metadata, diagram, and
   traceability; role-specific actions belong in `roles/`, while shared contract, authorization,
   and test evidence live in their dedicated files. A role document never replaces backend
   authorization or duplicates a global SSoT rule.
10. Treat a private design canvas as a working file only. A `design/` folder under `docs/` holds
    `README.md`, the canvas source as text in `source/`, and WebP exports of at most 300 KB each,
    exported only when a design is approved and only for changed screens (`DOC-007`,
    [ADR-037](adr/ADR-037-DESIGN-ASSET-WORKFLOW.md)).

The automated gate verifies required entry points, local target-file links in the active SSoT,
Policy Registry, deployment document, and Feature Cards; it also verifies unique Policy IDs,
known policy references, Feature Card structure, CI integration, unique ADR numbers/index entries,
and design folder structure (`DOC-007`).
It does not validate fragment anchors, TODO status, report evidence, all ADR content, or semantic correctness. Human semantic review remains
mandatory for product behavior, authorization, destructive migrations, and release policy.

---

## 2. Siklus Persiapan dan Pengerjaan Tugas (_Work Preflight & Task Lifecycle_)

### Flow ringkas enam tahap

Flow ini berlaku lintas agent dan penyedia AI. Detail assurance di §2A mendukung keenam tahap;
detail tersebut bukan rangkaian approval tambahan. Keputusan: [ADR-026](adr/ADR-026-CONCISE-AGENT-DELIVERY-FLOW.md).

1. **Ngobrol dan pahami kebutuhan.** Baca SSoT dan implementasi yang relevan. Tanyakan hanya
   keputusan material yang belum terjawab oleh user, SSoT, atau evidence; gabungkan pertanyaan
   terkait dalam satu pesan. Pilihan implementasi rutin mengikuti aturan yang sudah terkonfirmasi.
2. **Buat rencana singkat.** Tampilkan tujuan, scope, draft task, AC, risiko, strategi test, dan
   Approval Window bersama. Catat WRA, baseline, impact, dan evidence secara ringkas dalam satu
   record task/plan; area tidak terdampak cukup diberi `N/A` dengan alasan. Jangan mengulang
   analisis yang masih berlaku atau menyalinnya ke banyak dokumen.
3. **Satu persetujuan, lalu buat atau claim task.** Satu jawaban yang menyetujui rencana beserta
   window cukup untuk urutan yang disebutkan. Draft task sebelum persetujuan belum menjadi issue
   eksternal atau perubahan backlog. Gunakan task yang sudah ada bila cocok; jangan membuat duplikat.
4. **Kerjakan sampai kandidat teruji.** Jalankan implementasi, dokumentasi, pemeriksaan, dan
   perbaikan dalam scope tanpa approval per edit. Kebijakan baru dicatat lewat ADR dan SSoT sebelum
   implementasi; Feature Card terdampak diperbarui bersama kode dalam perubahan/PR yang sama.
5. **Test dan review sesuai dampak.** Jalankan tes regresi relevan; lint/typecheck untuk kode yang
   berubah; build bila frontend berubah; PostgreSQL dan UI evidence bila berlaku; serta
   `npm run docs:check` untuk perubahan dokumen/kebijakan. Review makna dokumen terhadap SSoT,
   kontrak, kode, dan AC secara terpisah dari pemeriksaan struktur. Pemeriksaan yang telah lulus
   diulang bila perubahan, kegagalan, atau scope baru membenarkannya; gap tetap dicatat.
6. **Kirim hasil singkat dan jaga kelanjutan.** Laporkan hasil, ringkasan test, tautan PR/evidence,
   gap, dan keputusan berikutnya. Simpan bukti rinci sekali memakai template laporan. Bedakan
   kandidat siap merge, sudah merge, dan hasil yang terverifikasi pada environment target; tutup
   task hanya saat AC dan verifikasi yang berlaku terpenuhi. Handoff memakai task yang sama,
   commit/baseline terakhir, approval yang masih valid, bukti, blocker, dan langkah berikutnya.

```mermaid
flowchart TD
    Understand["1. Pahami kebutuhan"] --> Plan["2. Rencana + draft task + Approval Window"]
    Plan --> Approval{"Satu persetujuan"}
    Approval -->|revisi| Plan
    Approval -->|setuju| Task["3. Buat / claim task"]
    Task --> Execute["4. Implementasi + dokumentasi"]
    Execute --> Verify["5. Test + review evidence dan dokumen"]
    Verify -->|perbaikan dalam scope| Execute
    Verify -->|kandidat teruji| Result["6. Hasil + PR + gap / langkah berikutnya"]
    Execute -.->|stop condition| Decision["Keputusan manusia"]
    Result --> Release["Persetujuan merge / release bila diperlukan"]
    Release --> Target["Verifikasi target sesuai AC"]
    Target -->|terpenuhi| Close["Tutup task + arsip bukti"]
    Target -->|temuan| Followup["Bug / follow-up tertaut"]
    Followup --> Plan
```

---

### 2A. Protokol Assurance Kerja AI (_AI Work Assurance Protocol_)

Protokol ini berlaku untuk pekerjaan yang akan mengubah repository, konfigurasi, data, atau
deployment. Tujuannya adalah membuat handoff manusia → AI → AI → manusia dapat diaudit tanpa
bergantung pada nama atau penyedia model. Model yang berbeda boleh menjalankan peran berbeda,
tetapi perbedaan model bukan bukti independensi atau kebenaran.

Keputusan tata kelola ini disetujui melalui
[ADR-016](adr/ADR-016-VENDOR-NEUTRAL-AI-WORK-ASSURANCE.md). Detail operasional tetap kanonis di
bagian ini.

```mermaid
flowchart LR
    Request["Permintaan manusia"] --> Analysis["Analisis SSoT, kode, capability, risiko"]
    Analysis --> Preflight["WRA + plan + pendekatan + AC-to-evidence"]
    Preflight --> Ready{"Ready?"}
    Ready -->|ready after split| Split["Pecah vertical slice"]
    Split --> Preflight
    Ready -->|blocked| Human["Keputusan manusia"]
    Ready -->|ready| Approval{"Plan + Approval Window disetujui sekali?"}
    Approval -->|revisi / belum setuju| Preflight
    Approval -->|setuju| Parent["Buat / claim parent task"]
    Parent --> Slice["Vertical slice teruji\nBE/FE/QA bila diperlukan"]
    Slice --> Execute["Pelaksana"]
    Execute --> Outcome{"Outcome evidence"}
    Outcome -->|sukses| Evidence["Evidence Package"]
    Outcome -->|gagal / blocked| Remediate["Catat failure evidence\nperbaiki, re-plan, Bug, atau Blocked"]
    Remediate --> Slice
    Evidence --> Verify["Verifikator independen / CI"]
    Verify --> Human
```

#### A. Analisis, plan, dan persetujuan user

Untuk setiap pekerjaan yang mengubah repository, konfigurasi, data, atau deployment, agent wajib
melakukan analisis sebelum mengubah berkas atau meng-claim Task. Analisis membaca SSoT yang relevan,
kontrak dan implementasi saat ini, lalu menyatakan fakta terkonfirmasi, konflik, capability/access,
risiko, dan area yang tidak dapat diverifikasi.

Berikutnya agent menawarkan plan dan pendekatan yang memuat WRA, scope, Acceptance Criteria (AC),
Change Impact Map, Decision Snapshot bila material, berkas yang mungkin berubah, serta strategi
evidence. Agent wajib meminta persetujuan eksplisit user atas plan dan pendekatan tersebut sebelum
membuat atau meng-claim parent Task maupun melakukan perubahan repository. Jika user meminta revisi
atau belum menyetujui, agent memperbarui plan dan tidak memulai eksekusi. Plan dan Approval Window
disajikan bersama; satu persetujuan mencakup keduanya bila scope dan urutannya jelas. Jangan meminta
persetujuan yang sama lagi pada claim, edit, test, commit, push branch, atau draft PR yang telah
tercakup. Jawaban yang mengacu pada plan tersebut seperti `setuju` atau `jalankan` berlaku untuk
urutan itu; diam, pesan ambigu, atau permintaan analisis saja bukan approval.

Persetujuan plan hanya mengizinkan scope yang disetujui. Persetujuan ini tidak menggantikan Apply
action untuk data Production, otorisasi backend, approval migrasi destruktif, atau keputusan rilis.
Permintaan baca-saja yang tidak mengubah repository tidak memerlukan gerbang persetujuan ini.

#### A.1 Approval Window dan larangan asumsi

Agent menyertakan satu **Approval Window** pada plan dan memperoleh persetujuan eksplisit user
atas paket tersebut sebelum mengubah state. Approval Window menggantikan checkpoint per-mutasi untuk pekerjaan
rutin yang terbatas; ia bukan otoritas terbuka untuk seluruh Task atau repository.

Rencana Approval Window wajib menyatakan: identitas Task; baseline commit; tujuan dan Acceptance
Criteria; daftar file atau path yang dibatasi; urutan state change yang diizinkan; pemeriksaan dan
bukti yang akan dijalankan; risiko/pemulihan; serta masa berlaku. Dengan satu approval, agent boleh
claim atau memperbarui status Task, mengubah berkas dalam scope, menjalankan pemeriksaan, memperbaiki
kegagalan yang masih berada dalam AC dan scope yang sama, membuat commit, mendorong branch non-
protected, membuat atau memperbarui Pull Request, dan mengaktifkan auto-merge sesuai
[ADR-028](adr/ADR-028-TIERED-AUTO-MERGE.md) (`AI-020`). Agent melaporkan outcome evidence ketika
urutan berakhir, bukan setelah setiap edit kecil.

Agent wajib berhenti dan meminta approval baru sebelum: push langsung ke branch protected, atau
merge di luar auto-merge bertingkat ADR-028 (Pull Request Tier 2 baru boleh ter-merge setelah Owner
memasang label `owner-approved`; agent tidak pernah memasang atau mencopot label itu);
deployment atau mutasi data Production; migrasi destruktif/backfill; perubahan authorization, RBAC,
secret, credential, atau dependency; force-push atau penulisan ulang riwayat; membuat artefak
eksternal yang tidak disebutkan; memperluas scope/path atau mengubah baseline; approval kedaluwarsa;
atau menangani kegagalan yang membutuhkan perubahan perilaku, keputusan produk, atau alternatif
material. Kebijakan broker V2 di §2A.K tetap memerlukan verifikasi scope, baseline, masa berlaku,
dan lease yang lebih ketat saat aktif.

Pembacaan SSoT, kode, kontrak, diff, status, atau output yang murni baca-saja boleh dilakukan tanpa
approval untuk membangun pertanyaan berbasis fakta; pemeriksaan tersebut tidak boleh dipakai sebagai
persetujuan tersirat. Fakta yang belum terbukti diberi label `unknown` atau `unverified`. Agent
dilarang mengisi kekosongan dengan asumsi, memilih alternatif material, atau melakukan mutasi yang
bergantung pada asumsi itu. Bila user tidak menjawab permintaan approval baru atau bukti primer tidak
tersedia, pekerjaan berstatus `Blocked` dan tidak maju secara diam-diam.

Sesudah approval, parent Task dipecah menjadi vertical slice yang masing-masing dapat dibuktikan
terhadap AC. Subtask Backend, Frontend, dan QA dibuat hanya bila slice memerlukannya; pemecahan per
lapisan tidak boleh menunda integrasi dan pengujian sampai seluruh layer selesai.

#### B. Work Readiness Assessment sebelum klaim

Sebelum mengklaim pekerjaan yang mengubah repository, agent membuat **Work Readiness Assessment
(WRA)**. WRA adalah estimasi risiko, bukan janji durasi atau kepastian bahwa implementasi akan
berhasil. Nilai delapan dimensi berikut dari `0` sampai `2`:

| Dimensi                  | 0             | 1                    | 2                             |
| ------------------------ | ------------- | -------------------- | ----------------------------- |
| Kejelasan Requirement    | jelas         | asumsi kecil         | ambigu atau konflik           |
| Lapisan terdampak        | satu          | dua                  | frontend, API, dan database   |
| Data/migrasi             | tidak ada     | additive             | destruktif atau backfill      |
| Authorization            | tidak berubah | pemeriksaan tambahan | boundary baru                 |
| Shared contract          | tidak berubah | kompatibel           | breaking change               |
| Ketersinggungan          | lokal         | beberapa konsumen    | lintas fitur/modul            |
| Validasi                 | static/unit   | integration          | PostgreSQL, UAT, atau runtime |
| Ketergantungan eksternal | tidak ada     | dapat dimock         | layanan atau akun nyata       |

| Total | Klasifikasi dan tindakan minimum                                                            |
| ----- | ------------------------------------------------------------------------------------------- |
| 0–4   | Kecil; satu agent dapat menjalankan bila seluruh AC dapat dibuktikan.                       |
| 5–8   | Sedang; sertakan Change Impact Map dan review terpisah.                                     |
| 9–12  | Besar; pecah menjadi vertical slice sebelum implementasi.                                   |
| 13–16 | Sangat berisiko; butuh keputusan manusia dan rencana rollout/recovery sebelum implementasi. |

WRA juga menyatakan apakah agent memiliki akses untuk membaca SSoT, melihat kondisi repository,
mengubah berkas yang diperlukan, menjalankan pemeriksaan yang diwajibkan, memakai PostgreSQL,
mengakses browser/runtime atau layanan eksternal bila AC memerlukannya, serta bagian yang tidak
dapat diverifikasi. Status WRA hanya `Ready`, `Ready after split`, atau `Blocked`. `Ready` dilarang
jika salah satu Acceptance Criteria (AC) belum memiliki jalur evidence objektif.

#### C. Kontrak pembuktian Acceptance Criteria

Sebelum implementasi, rencana memetakan setiap AC ke bukti minimum: cara membuktikan, environment,
pelaksana, verifikator, dan level evidence yang dibutuhkan. Contoh: penolakan akses memerlukan
integration test `403`; persistensi memerlukan write lalu read-back melalui API pada PostgreSQL
disposable; state UI memerlukan component/browser test; perjalanan nyata memerlukan UAT pada
environment yang sesuai.

| Level | Nama        | Bukti yang diizinkan                                                    | Batasan                                                                            |
| ----- | ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| E0    | Claim       | Pernyataan agent tanpa sumber primer.                                   | Tidak pernah cukup untuk menerima AC.                                              |
| E1    | Inspection  | Pembacaan kode, kontrak, atau dokumen.                                  | Tidak membuktikan eksekusi runtime.                                                |
| E2    | Executed    | Perintah test, lint, typecheck, atau build dengan output dan exit code. | Hanya membuktikan cakupan pemeriksaan yang dijalankan.                             |
| E3    | Persisted   | Data ditulis dan dibaca kembali melalui PostgreSQL/API terautentikasi.  | Environment dan scope data wajib dicatat.                                          |
| E4    | Runtime/UAT | Perilaku diamati pada aplikasi/environment yang ditentukan.             | Tidak menggantikan tes integrasi bila persistensi/otorisasi juga harus dibuktikan. |

Evidence level tidak boleh dinaikkan karena agent lain mempercayai laporan. Peningkatan hanya boleh
terjadi setelah sumber primer atau pemeriksaan baru benar-benar dilakukan. Bukti yang tidak tersedia
ditulis sebagai `unverified` atau gap, tidak diisi dengan inferensi atau data yang dibuat-buat.

#### D. Outcome bukti sukses dan gagal

Setiap pemeriksaan yang dijalankan menghasilkan outcome yang dicatat pada Evidence Package dan
laporan. Outcome `sukses` memuat AC yang dibuktikan, perintah atau observasi primer, environment,
exit code, jumlah pass/fail/skip/warning, level evidence tercapai, dan batas cakupannya. Outcome
`gagal` atau `blocked` memuat AC yang terdampak, output kegagalan atau kondisi blocker, environment,
langkah reproduksi bila tersedia, level evidence yang benar-benar tercapai, dan tindakan lanjutan.

Kegagalan tidak boleh disembunyikan dengan menghapus, men-skip, atau melemahkan test. Jalur tindak
lanjutnya adalah memperbaiki lalu menjalankan ulang pemeriksaan; membuka Bug bila merupakan defect
produk; memperbarui plan bila scope/pendekatan perlu berubah; atau menandai Task `Blocked` bila
otoritas, dependency, atau evidence primer tidak tersedia. Outcome `sukses` belum menerima AC sampai
verifikator independen atau CI yang mencakup AC menyatakan hasilnya.

Untuk hasil uji produk yang persisten, status `TestResult`, Evidence Manifest, Bug, dan retest tetap
diatur secara kanonis oleh [Workflow & Role Governance §5–§6](2_WORKFLOW_AND_ROLES.md#5-manajemen-pengujian-native-qa-qa-test-management). Bagian ini mengatur outcome pekerjaan agent dan
tidak menggandakan lifecycle QA tersebut.

#### E. Analisis perubahan dan keputusan teknis

Setiap rencana menyertakan **Change Impact Map** untuk area yang relevan: pemanggil dan error
Function lokal; export/state/event Modul; alur peran Feature; shared contract; database/migrasi;
authorization; UI states; evidence/release; operasional/deployment; dan SSoT/ADR/laporan.

Klasifikasikan perubahan sebagai `Function change` (lokal), `Module change` (beberapa konsumen),
`Feature change` (perjalanan pengguna), atau `Cross-boundary change` (contract, data,
authorization, atau release gate). Klasifikasi yang lebih luas meningkatkan evidence dan kebutuhan
review; klasifikasi tidak menggantikan Policy ID atau ADR yang sudah wajib.

Perubahan yang memiliki alternatif material—terutama contract, data, authorization, workflow,
arsitektur, migration, atau rollout—wajib mempunyai **Decision Snapshot**: masalah, pendekatan
saat ini, opsi yang dipertimbangkan, pro dan kontra, pilihan beserta alasan, opsi yang ditolak,
dampak kompatibilitas, rollout/rollback, dan konsekuensi bila tidak diubah. Perbaikan lokal yang
jelas seperti typo tidak memerlukan snapshot penuh; ADR tetap wajib saat policy berubah.

#### F. Handoff dan verifikasi independen

Agent perencana tidak mengklaim implementasi selesai. Agent pelaksana tidak menjadi satu-satunya
pihak yang menyatakan hasilnya benar. Handoff ke agent lain memuat: identitas tugas dan AC;
peran/identitas agent; commit atau working-tree baseline; SSoT dan Policy ID; fakta, asumsi, dan
keputusan manusia termasuk persetujuan plan; berkas diperiksa/berubah serta ringkasan diff;
perintah aktual beserta exit code, pass/fail/skip/warning; environment/data; outcome sukses/gagal
dan evidence level per AC; area belum diverifikasi; risiko, rollback, dan langkah berikutnya.

Verifikator memeriksa sumber primer—diff, kontrak, output pemeriksaan, database, atau runtime—dan
bukan hanya ringkasan pelaksana. Hasilnya wajib salah satu dari `Accepted`, `Accepted with gaps`,
`Rejected`, atau `Blocked`, berikut alasan dan AC yang terpengaruh. Untuk pekerjaan kecil,
CI deterministik dapat menjadi verifikator bila ia mencakup seluruh AC. Pekerjaan bernilai 5–8
memerlukan review terpisah; pekerjaan bernilai 9–16 memerlukan verifikator independen serta
keputusan manusia sesuai batas WRA. Verifikator harus memiliki konteks dan akses yang cukup untuk
mereproduksi bukti; memakai model lain adalah opsional, bukan pengganti independensi tersebut.

#### G. Ringkasan keputusan manusia

Sebelum handoff akhir, agent menyajikan ringkasan yang dapat dibaca manusia: hasil yang dapat
dipercaya, AC/evidence yang terpenuhi, gap atau risiko, pilihan/pro–kontra yang material, perubahan
yang terdampak, dan keputusan yang masih membutuhkan manusia. Ringkasan ini mengarahkan pembaca ke
evidence terperinci tetapi tidak menyembunyikan batas verifikasi.

#### H. Quality review berbukti

Sebelum pekerjaan yang mengubah repository dinyatakan selesai, pelaksana atau verifikator menjalankan
quality review yang proporsional terhadap Change Impact Map. Review memakai sumber primer—pencarian
kode, dependency/import graph bila tersedia, diff, kontrak, tes, dan dokumentasi—bukan asumsi dari
nama file atau ringkasan agent. Hasilnya mencatat scope, metode, temuan, bukti, serta status tiap
dimensi berikut:

| Dimensi                        | Pertanyaan yang harus dijawab                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Reuse / DRY                    | Apakah atom, modul, helper, kontrak, atau aturan bisnis yang sudah ada dapat dipakai alih-alih menambah implementasi paralel?         |
| Duplikasi atau tumpang tindih  | Apakah perubahan membuat dua fungsi, endpoint, state, perhitungan, atau dokumen kanonis yang melakukan tanggung jawab sama?           |
| Kode usang atau tidak terpakai | Apakah export, import, dependency, cabang, test fixture, konfigurasi, atau dokumentasi menjadi tidak dirujuk atau tidak lagi benar?   |
| Best practice dan boundary     | Apakah desain tetap mengikuti SSoT, kontrak, otorisasi backend, migrasi, error handling, accessibility, dan batas layer yang berlaku? |
| Bukti regresi                  | Apakah pemeriksaan yang benar-benar dijalankan mencakup perilaku terdampak dan mencatat batas yang belum tercakup?                    |

`Tidak ada temuan` hanya sah bila metode dan scope inspeksinya dicatat. Temuan tidak boleh dihapus
dari laporan: setiap temuan menjadi perbaikan dalam scope, follow-up, atau blocker dengan alasan dan
persetujuan user. Quality review tidak menggantikan test, PostgreSQL evidence, QA Test Result, atau
verifikasi independen yang diwajibkan bagian lain.

#### I. Evidence lintas layer: responsivitas, relasi database, dan performa

Untuk perubahan frontend, agent mengikuti [UI Design System §7](3_UI_ATOMIC_DESIGN_SYSTEM.md#7-responsive--atomic-quality-gate): bukti untuk ponsel, tablet, dan desktop dicatat bersama scope
interaksi dan state yang diuji; review Atomic menentukan reuse atau pemecahan berdasarkan tanggung
jawab independen, bukan jumlah baris. UI yang mengubah layout tetapi tidak memiliki bukti tablet
tetap `unverified` dan tidak dapat diklaim selesai.

Untuk perubahan model, migrasi, repository, service, endpoint, atau query, evidence package
menyatakan relasi/ownership, cardinality, foreign key dan lifecycle penghapusan, Workspace scope,
transaksi, indeks, serta risiko N+1 atau unbounded read. Bila akses data berisiko atau metrik
menunjukkannya, jalankan dan catat `EXPLAIN`/`EXPLAIN ANALYZE` pada PostgreSQL disposable dengan
data representatif; jangan menjalankan query diagnostik berat di Production tanpa otoritas khusus.

Setiap perubahan yang dapat memengaruhi performa frontend atau backend menentukan metode pengukuran
yang sesuai sebelum implementasi: misalnya build/payload dan render/loading route di frontend; atau
query count, pagination, query plan, dan latency endpoint di backend. Catat baseline bila tersedia,
environment/data, hasil, dan gap. Tidak ada baseline atau angka budget yang belum disetujui bukan
izin untuk mengklaim performa; statusnya `unverified` atau `Blocked` sesuai AC.

#### J. Keputusan teknologi dan model AI

Sebelum menambah atau mengubah teknologi, provider/model AI, prompt strategy, structured output,
retrieval/context source, atau fallback, agent membuat Decision Snapshot yang mencatat: tujuan dan
AC, alternatif kompatibel dengan stack, data classification dan data yang dikirim, authorization
dan secret boundary, kualitas/evaluasi yang dapat direproduksi, latency, biaya, failure/retry/
fallback behavior, observability, rollout/rollback, serta bukti yang diperlukan. Model/vendor tidak
boleh dipilih hanya karena nama atau asumsi kemampuan; perubahan tetap mengikuti Approval Window
atau high-risk approval, cited-draft/Apply boundary, dan kontrak yang berlaku.

#### K. Batas kapabilitas broker perubahan agent

Untuk lingkungan agent terkelola yang telah mengaktifkan V2, agent tidak mendapat kapabilitas
tulis langsung ke worktree repository. Agent boleh membaca, menganalisis, membuat diff/patch, dan
menjalankan pemeriksaan yang tidak mengubah state. Satu-satunya jalur mutasi adalah broker yang
terpisah dari environment agent dan memegang worktree bersih miliknya sendiri.

Sebelum menerapkan patch, broker wajib memverifikasi record approval eksternal yang berlaku,
task ID, digest rencana, baseline commit, daftar file yang persis, state change yang diizinkan,
masa berlaku, serta lease tulis eksklusif untuk task tersebut. Broker menolak patch saat salah satu
fakta itu tidak cocok, approval kedaluwarsa, scope bertambah, atau lease dipegang pelaksana lain.
Approval melekat pada task dan scope, bukan pada vendor atau identitas agent; handoff hanya boleh
terjadi setelah lease dilepas atau kedaluwarsa dan pemeriksaan yang sama lulus kembali.

Broker menyimpan audit yang cukup untuk mereproduksi keputusan (task, actor, record approval,
file yang diminta/diterapkan, baseline dan hasil), tetapi tidak boleh menyimpan atau mencetak token,
kredensial, atau isi secret. V2 tidak dapat diklaim aktif hanya karena dokumen, hook, atau wrapper
repository ada; uji runtime harus membuktikan bahwa tulis langsung benar-benar ditolak dan jalur
broker saja yang dapat memodifikasi worktree. Pengecualian, recovery, dan rollback tetap memerlukan
otoritas manusia yang eksplisit.

---

### 2B. Tahap SDLC Feature (_Staged Feature SDLC_)

Keputusan: [ADR-029](adr/ADR-029-STAGED-FEATURE-SDLC.md) (`SDLC-001`). Bagian ini menambahkan tahap
produk **sebelum** implementasi. Flow enam tahap di §2 dan protokol §2A tetap mengatur setiap phase;
tidak ada approval per-edit yang ditambahkan.

```mermaid
flowchart TD
    S0["0. Problem — problem.md"] --> G0{"G0"}
    G0 --> S1["1. Opsi Solusi — solution.md"]
    S1 --> P{"Policy berubah?"}
    P -->|ya| ADR["ADR + SSoT"] --> G1{"G1"}
    P -->|tidak| G1
    G1 --> S2["2. PRD — product.md, roles/, contracts.md, authorization.md"]
    S2 --> G2{"G2"}
    G2 --> S3["3. Breakdown — breakdown.md"]
    S3 --> G3{"G3 = Approval Window phase"}
    G3 --> S4["4. Build phase — phases/PHASE-NN.md"]
    S4 --> S5["5. Test & Review — testing.md"]
    S5 -->|gagal dalam scope| S4
    S5 -->|Accepted, masih ada phase| G3
    S5 -->|Accepted, phase terakhir| S6["6. Release & Close — release.md"]
```

| Tahap             | Dokumen di folder Feature                                  | Isi wajib                                                                                                  | Gerbang                                              |
| ----------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 0 Problem         | `problem.md`                                               | Masalah, bukti, pihak terdampak, dampak bila tidak dikerjakan, metrik sukses, unknown                      | G0 — PO/Owner                                        |
| 1 Opsi Solusi     | `solution.md`                                              | Minimal dua opsi plus "tidak dikerjakan", pro/kontra, rekomendasi, dampak policy (Decision Snapshot §2A.E) | G1 — Owner                                           |
| 2 PRD             | `product.md`, `roles/`, `contracts.md`, `authorization.md` | Requirement dan AC ber-ID dengan bukti minimum, user flow, wireframe per state UI, phone/tablet/desktop    | G2 — PO                                              |
| 3 Breakdown       | `breakdown.md`                                             | Phase sebagai vertical slice (WRA ≤ 8), task BE · FE · QA per phase, dependensi, stop condition            | G3 — Owner; menjadi Approval Window phase berikutnya |
| 4 Build           | `phases/PHASE-NN.md`                                       | Approval Window, log perubahan, pemeriksaan, deviasi                                                       | Dalam window G3                                      |
| 5 Test & Review   | `testing.md`                                               | AC → bukti E0–E4, outcome sukses/gagal, quality review §2A.H, hasil verifier                               | G5 — verifier/CI                                     |
| 6 Release & Close | `release.md`                                               | Tier merge, deploy, verifikasi target, QA sign-off, keputusan rilis, checklist penutupan                   | G6 — PO; Owner untuk Tier 2                          |

**Jalur proporsional.** Agent memilih jalur dari WRA dan menuliskannya:

- **Cepat** — WRA 0–4, satu layer, tanpa perubahan contract, data/migrasi, authorization, atau
  release gate: satu [Quick Card](plans/QUICK_CARD_TEMPLATE.md), lalu Build → Test → Close.
- **Standar** — WRA 5–8: tahap 0–6; `solution.md` boleh ringkas bila tidak ada alternatif material.
- **Penuh** — WRA ≥ 9, atau lintas role, data/migrasi, authorization, maupun release gate: semua
  tahap, beberapa phase, dan verifikator independen.

**Gerbang.** G0–G2 adalah keputusan produk, bukan izin mutasi repository. Draft tahap 0–2 disiapkan
baca-saja dan ditampilkan di chat; dokumen yang disetujui di-commit di dalam Approval Window G3. Pada
jalur Cepat dan Standar, G0–G2 boleh disetujui dalam satu jawaban. Diam, permintaan analisis, atau
jawaban ambigu bukan persetujuan gerbang.

**Stage Card.** Pada setiap gerbang, agent menampilkan kartu berikut dan mencatat barisnya di Stage
Tracker `README.md` Feature:

```md
### Tahap <N>/6 — <nama tahap>

**Feature:** <FEATURE-ID> · **Jalur:** <Cepat|Standar|Penuh> (WRA <n>/16) · **Status:** <Draft|Menunggu persetujuan|Disetujui|Blocked>
**Dokumen:** <link>
**Ringkasan:** <≤5 poin>
**Fakta terkonfirmasi:** <fakta — sumber primer>
**Unknown / unverified:** <hal — cara membuktikan, atau "Tidak ada">
**Keputusan yang diperlukan:** <pertanyaan, opsi, rekomendasi>
**Balas:** `setuju G<N>` · `revisi tahap <N>: <catatan>` · `stop`
```

Hal yang memengaruhi AC tetapi masih `unknown` membuat tahap `Blocked` atau menjadi pertanyaan; tidak
diisi tebakan. Tahap 4–5 menambahkan `perintah — exit code — pass/fail/skip`; tahap 6 menambahkan
tier, PR, dan apakah merge memicu deploy Production.

**Contoh permintaan ke agent:** `Tahap 0: <masalah>` · `Tahap 1 untuk <FEATURE-ID>` ·
`Tahap 2, pakai opsi B` · `Tahap 3 untuk <FEATURE-ID>` · `Setuju G3, jalankan Phase 1` ·
`Status <FEATURE-ID>` · `Revisi tahap 2: <catatan>` · `Quick fix: <masalah>`.

Template tahap ada di [Feature folder template](features/_template/README.md). Kartu Feature legacy
satu-file tetap sah dan tidak wajib dimigrasi kecuali Feature tersebut dikerjakan ulang.

**Penegakan otomatis (`SDLC-002`, [ADR-030](adr/ADR-030-SDLC-GATE-ENFORCEMENT.md)).**

- Buat record dengan `npm run sdlc:new -- feature <FEATURE-ID>` atau
  `npm run sdlc:new -- quick <TASK-ID>`; jangan menyalin template secara manual.
- `npm run docs:check` memvalidasi setiap folder Feature: Stage Tracker berisi tahap 0–6 dengan
  status yang diizinkan; tahap `Disetujui`/`Selesai` wajib mencatat penyetuju dan tanggal, semua
  tahap sebelumnya juga sudah disetujui, dan dokumennya memiliki satu Status tanpa placeholder
  (`TBD`, `YYYY-MM-DD`, `[FEATURE-ID]`, `<…>`). Quick Card di `docs/plans/quick/` divalidasi dengan
  aturan yang sama serta WRA ≤ 4/16.
- CI menjalankan `npm run sdlc:check` terhadap base PR dan menolak (a) perubahan kode aplikasi
  (`apps/`, `packages/`, `api/`, `database/`) tanpa folder Feature yang ikut berubah dan tahap 3
  Breakdown-nya disetujui, atau Quick Card yang disetujui; serta (b) penambahan Feature Card
  satu-file baru.
- **Test Case (`TEST-002`, [ADR-064](adr/ADR-064-TEST-CASE-WITH-EVERY-CHANGE.md)).** `sdlc:check` juga
  menolak perubahan kode aplikasi bila Quick Card atau `testing.md` Feature-nya tidak memuat baris
  `**Test Case:**` berisi ID dari [katalog Test Case](test-cases/README.md), atau `Tidak perlu — ` diikuti
  alasannya. `npm run tc:check` menolak Test Case yang isiannya kurang atau yang tes otomatisnya hilang.
- Pemeriksaan ini membuktikan bahwa gerbang **tercatat**; kebenaran isi dan persetujuan di chat tetap
  diverifikasi manusia atau verifikator sesuai §2A.F.
- **Kelengkapan dokumen (`DOC-006`, [ADR-033](adr/ADR-033-DOCUMENTATION-COMPLETENESS-RATCHET.md)).**
  `npm run docs:completeness` (bagian dari `validate`) menolak gap baru: endpoint yang tidak disebut di
  dokumen fitur (`DS-R01`), model tanpa domain ERD (`DS-R02`), item TODO tanpa baris `Layer:`
  (`DS-R03`), role tanpa baris UX matrix (`DS-R04`), dan fitur di luar katalog (`DS-R05`). Gap lama
  tercatat di `quality/doc-baseline.json`; setelah membereskannya jalankan
  `npm run docs:baseline -- --shrink`. Menambah entri baseline adalah pengecualian Tier 2. Portal
  lokal: `npm run docs:extract && npm run docs:portal`.

---

## 3. Kebijakan Basis Data & Bukti Pengujian (_Database & Test Evidence_)

> [!CAUTION]
> **Larangan Data Tiruan (Mock Data) di Jalur Produksi:**
> Jalur eksekusi aplikasi dan validasi manual wajib menggunakan data persisten yang dikembalikan oleh backend terotentikasi. Dilarang keras menggunakan array hardcoded, browser-only state, fallback dummy data, atau fabricated URLs sebagai data produksi.

```mermaid
graph TD
    Start["Eksekusi Tes Integrasi Backend"] --> DBInit["1. Hubungkan ke Disposable PostgreSQL Test Database"]
    DBInit --> Migrate["2. Jalankan Seluruh Canonical Migrations (Clean Slate)"]
    Migrate --> Seed["3. Seed Contract-Valid Records via Factories"]
    Seed --> ExecuteAction["4. Eksekusi API Mutation / Service Endpoint"]
    ExecuteAction --> AssertPersisted["5. Assert Data Persisten di PostgreSQL + Audit Log"]

    AssertPersisted --> CheckResult{"Hasil Assertion?"}
    CheckResult -- "Pass" --> Green["Tes Lolos (Valid Test Evidence Tercatat)"]
    CheckResult -- "Fail" --> FixCode["Perbaiki Kode Implementasi (Dilarang Melemahkan/Menghapus Tes)"]
    FixCode --> ExecuteAction

    classDef step fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef ok fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef fail fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;

    class DBInit,Migrate,Seed,ExecuteAction,AssertPersisted step;
    class Green ok;
    class FixCode fail;
```

### A. Aturan Pengujian Integrasi Database PostgreSQL

- Pengujian integrasi API/database wajib menggunakan **PostgreSQL test database yang bersih (_disposable_)** dengan migrasi kanonikal yang diterapkan secara penuh.
- Fixture data hanya diizinkan di dalam kode bantuan pengujian (_test helper/factories_) dan harus memenuhi semua validasi foreign key database.
- **Mocking yang Diizinkan**: Hanya untuk layanan eksternal pihak ketiga (Firebase auth, Google Drive API, pengiriman email).
- **Mocking yang DILARANG**: Dilarang melakukan mock pada Sequelize model, query layer, otorisasi, migrasi, atau interface backend internal dalam tes integrasi.

### B. Larangan Melemahkan Tes (_Test Integrity_)

- Dilarang keras menghapus, men-skip (`test.skip`), atau mengubah ekspektasi tes yang gagal semata-mata agar build menjadi hijau (_green_).
- Perbaiki implementasi kode atau perbarui ekspektasi hanya jika ada perubahan kebijakan produk yang disetujui secara resmi.

---

## 4. Gerbang Definisi Selesai (_Definition of Done - DoD Gate_)

```mermaid
graph TD
    TaskSubmit["Penyelesaian Item Tugas di TODO.md"] --> C1{"1. Kriteria Penerimaan Sesuai?"}
    C1 -- "Ya" --> C2{"2. RBAC & Validasi API Ditegakkan?"}
    C1 -- "Tidak" --> Reject["Belum Selesai (Revisi Implementasi)"]

    C2 -- "Ya" --> C3{"3. UI Sesuai Stitch Tokens & WCAG 2.2 AA?"}
    C2 -- "Tidak" --> Reject

    C3 -- "Ya" --> C4{"4. Penanganan 5 State UI Lengkap?"}
    C3 -- "Tidak" --> Reject

    C4 -- "Ya" --> C5{"5. Persistensi PostgreSQL Terbukti Nyata?"}
    C4 -- "Tidak" --> Reject

    C5 -- "Ya" --> C6{"6. Seluruh Tes & Build Lolos (Exit 0)?"}
    C5 -- "Tidak" --> Reject

    C6 -- "Ya" --> C7{"7. Laporan di docs/reports/ Tersimpan?"}
    C6 -- "Tidak" --> Reject

    C7 -- "Ya" --> DoneMark["TANDAI SELESAI (DONE DI TODO.MD)"]
    C7 -- "Tidak" --> Reject

    classDef pass fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef fail fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;
    classDef check fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;

    class DoneMark pass;
    class Reject fail;
    class C1,C2,C3,C4,C5,C6,C7 check;
```

---

## 5. Template Laporan Serah Terima (_Agent Report Template_)

Gunakan satu template kanonikal di
[`AGENT_REPORT_TEMPLATE.md`](../AGENT_REPORT_TEMPLATE.md) saat membuat laporan di
`docs/reports/`. Jangan menyimpan salinan template lain karena salinan dapat berkembang menjadi
kontrak pelaporan yang berbeda.
