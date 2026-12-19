# DELIVERY-FLOW-MODERNIZATION — Alur PO/Dev/QA, Rilis Berversi, dan Skema Production

**Status:** Arah disetujui — K1–K14 diputuskan Owner 2026-12-19 (§5: K1–K4 satu per satu, K5–K14 "setuju" atas rekomendasi). K15 terbuka. Belum ada fase yang dimulai; setiap fase tetap butuh Quick Card/PRD sendiri.
**Disusun:** Claude, 2026-12-19 (Asia/Jakarta)
**Baseline inspeksi:** `main` @ `be3d94d5` (setelah PR #252 dan #253); disimpan di repo dari `main` @ `5f85901`
**Jalur SDLC:** Program — setiap fase menjadi Quick Card atau folder Feature sendiri sesuai WRA (`SDLC-001`, `SDLC-002`)
**Policies terkait:** `RELEASE-002`, `RELEASE-005`, `AI-021`, `AUTH-013`, `FLOW-001`, `DOC-007`, `TEST-001`

**Pemicu:** Owner menanyakan apakah alur PO dan Dev sudah sesuai praktik industri, lalu meminta: Developer bisa menangani status setelah mengirim, daftar fitur yang akan rilis dan yang sedang di Production, kejelasan cakupan tiket/bug, versioning otomatis, serta skema dan pengetesan Production. Semua diminta digabung menjadi satu solusi.

**Terkait:** [ADR-054](../adr/ADR-054-QA-KPI-DATA-AND-PRODUCT-RELEASES.md) (`RELEASE-005`), [QA-KPI-DATA](../features/QA-KPI-DATA/README.md) (KD-P3 belum mulai), [QLICKHUB_FOLLOWUP_F1_F4_PLAN](QLICKHUB_FOLLOWUP_F1_F4_PLAN.md) (F4 UAT/deploy/smoke), [2_WORKFLOW_AND_ROLES](../2_WORKFLOW_AND_ROLES.md) §1, §2, §4, §6, §7, ADR-013 (putaran review), Quick Card [DEV-FLOW-HANDOFF-UI](quick/DEV-FLOW-HANDOFF-UI.md) dan [DEV-FLOW-QA-HANDOFF-NOTIFICATION](quick/DEV-FLOW-QA-HANDOFF-NOTIFICATION.md) (sudah selesai).

**Desain UI:** [ekspor dan sumber di `delivery-flow-modernization/design/`](delivery-flow-modernization/design/README.md)

Dokumen ini adalah payung program. Dokumen ini belum menjadi policy dan tidak memberi izin mutasi.

## 1. Kondisi hari ini (bukti)

| #   | Area                               | Fakta                                                                                                                                                                                                                                                                                                                                                                                                                  | Bukti                                                                                                                                                      |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Readiness                          | "Siap Dikerjakan" terbentuk bila Brief disetujui dan semua Requirement aktif punya AC; masih **mode observasi**, hard gate ditunda. Masukan Dev/QA hanya informatif.                                                                                                                                                                                                                                                   | `2_WORKFLOW_AND_ROLES.md` §2 "Kesiapan Requirement"                                                                                                        |
| G2  | Serah-terima                       | Developer hanya `todo→in_progress→in_review` dan `changes_requested→in_progress`. Dari `in_review` Developer tidak punya transisi (tidak bisa tarik kembali). Semua subtask Dev menunggu QA/Planner.                                                                                                                                                                                                                   | `apps/api/src/policies/taskPolicy.ts` (`validDevTransitions`)                                                                                              |
| G3  | Ukuran antrean                     | Tidak ada penanda "QA mulai mereview"; event putaran review append-only baru direncanakan (ADR-013 P2). Waktu tunggu di `in_review` tidak terukur.                                                                                                                                                                                                                                                                     | `2_WORKFLOW_AND_ROLES.md` §4 "Definisi Putaran Review"                                                                                                     |
| G4  | Pipeline                           | Tidak ada integrasi PR/CI/deploy. Build/versi diketik manual saat serah-terima. Tidak ada metrik DORA.                                                                                                                                                                                                                                                                                                                 | `apps/api/src/modules` (tidak ada modul GitHub/webhook)                                                                                                    |
| G5  | Refinement                         | Alur PO berurutan: Brief → PRD → Requirement → AC → Task, lalu Dev/QA.                                                                                                                                                                                                                                                                                                                                                 | `2_WORKFLOW_AND_ROLES.md` §1                                                                                                                               |
| G6  | Daftar rilis                       | Keputusan Rilis hanya per Feature (panel di halaman Feature + item Tugas Saya PO). Tidak ada halaman daftar fitur yang akan rilis atau yang sedang di Production.                                                                                                                                                                                                                                                      | `ReleaseAssurancePanel.tsx`, `App.tsx` (tidak ada route rilis)                                                                                             |
| G7  | Rilis per produk                   | Sudah **diputuskan** (ADR-054 D2/D7/D8/D9): `releases` + `release_features` per Workspace, Go/No-Go QA koordinator, persetujuan PO/Owner/Admin, `released_at`. Fase KD-P3, belum mulai, bergantung KD-P2.                                                                                                                                                                                                              | ADR-054; `docs/features/QA-KPI-DATA/breakdown.md`                                                                                                          |
| G8  | Tiket & Bug                        | Data keduanya per Workspace (`workspace_id` wajib; nomor tiket unik per Workspace). Halaman Bug lintas Workspace (filter "Semua workspace"); halaman Tiket hanya Workspace aktif.                                                                                                                                                                                                                                      | `bug.ts`, migrasi `20261209000106`, `BugHubPage.tsx`, `TicketsPage.tsx`                                                                                    |
| G9  | Data produksi                      | Bug `production` sudah bisa merujuk keputusan rilis (`release_id`).                                                                                                                                                                                                                                                                                                                                                    | `2_WORKFLOW_AND_ROLES.md` §6                                                                                                                               |
| G10 | Perubahan scope setelah dikerjakan | PO/Owner/Admin bisa menambah atau mengubah AC dan Requirement kapan pun, termasuk saat subtask `in_progress`/`in_review`. Tambah/ubah AC tercatat di Activity Task dan membuat baseline readiness baru diam-diam, **tanpa notifikasi** ke Dev/QA dan tanpa alasan wajib. Ubah judul/deskripsi Requirement **tidak tercatat** di Activity. Subtask `in_review` tetap bisa disetujui walau ada AC baru yang belum dicek. | `requirementService.ts` (`createAcceptanceCriterion`, `updateAcceptanceCriterion`, `updateRequirement`), `featureReadinessService.ts` `ensureAutoBaseline` |
| G11 | Versi rilis di KD-P3               | AC-6.1 QA-KPI-DATA meminta versi **diketik** saat membuat Rilis. Bertentangan dengan K1/K2 (versi otomatis).                                                                                                                                                                                                                                                                                                           | `docs/features/QA-KPI-DATA/product.md` AC-6.1                                                                                                              |
| G12 | Pipeline produk                    | Owner: belum ada pipeline deploy untuk produk. Deploy terjadi di luar qlickHub; tanggal rilis dicatat manual.                                                                                                                                                                                                                                                                                                          | Owner, 2026-12-19                                                                                                                                          |
| G13 | Skema Production                   | Alur berhenti di Keputusan Rilis. Proposal F4 (UAT staging → catat deploy → smoke → Live) dirancang **per Feature** (`feature_deployments`) sebelum ADR-054 dan K5–K7-nya belum diputuskan. Siklus uji punya `environment` teks bebas.                                                                                                                                                                                 | `QLICKHUB_FOLLOWUP_F1_F4_PLAN.md` §F4                                                                                                                      |

## 2. Prinsip solusi

1. **Ukur dulu, baru ubah gerbang.** Setiap perubahan aturan didahului data waktu tunggu (G3), sesuai pola observation mode readiness.
2. **Jejak audit tetap.** Separation of duties, hasil uji imutabel, dan Keputusan Rilis per Feature tidak dilemahkan; yang dikurangi adalah waktu tunggu, bukan kontrol.
3. **Satu entitas Rilis.** Daftar rilis, versioning, deploy, dan smoke dibangun di atas `releases` ADR-054 (KD-P3), bukan entitas baru.
4. **Angka dari sistem, bukan diketik.** Nomor versi dan metrik dihitung server; sejalan dengan AI-021.
5. **Batch kecil.** Fase kecil, PR terpisah, masing-masing bisa di-merge sendiri.

## 3. Solusi per jalur

### Jalur A — Serah-terima Dev → QA tanpa antrean buta (G2, G3)

- **A1 Mulai review + tarik kembali (K3).**
  - QA (atau reviewer berwenang) menekan **"Mulai review"** pada subtask `in_review`; server mencatat event putaran review append-only (memenuhi ADR-013 P2).
  - Selama review **belum dimulai**, Developer pelaksana bisa **"Tarik kembali"** (`in_review → in_progress`) dengan alasan wajib; QA mendapat notifikasi pembatalan serah-terima. Setelah review dimulai, tombol hilang dan Developer memakai Diskusi.
  - Waktu tunggu (kirim → mulai review) dan waktu review (mulai → keputusan) terukur per subtask.
- **A2 Antrean terlihat (advisory).** Leader Hub dan Tugas Saya QA menampilkan umur di `in_review` dan menandai yang melewati ambang (mis. >1 hari kerja). Tanpa blokir otomatis.
- **A3 Review berbasis risiko (K7, setelah data A1 ≥ 1 bulan).** Subtask berisiko rendah boleh disetujui reviewer Developer lain; QA tetap menguji di Subtask QA dan sign-off tetap wajib. Butuh ADR dan Tier 2.

### Jalur B — Refinement bersama, readiness tetap non-blocking (G1, G5)

- **B1 Usulan AC dari Dev dan QA.** Developer dan QA yang ditugaskan pada Feature bisa **mengusulkan** AC; PO menerima/menolak (riwayat tersimpan). Planner tetap satu-satunya yang memutasi Requirement (ADR-010).
- **B2 Tanda refinement.** "Ditinjau bersama: PO ✓ Dev ✓ QA ✓" (siapa sudah membaca AC). Informatif, bukan gerbang.
- **B3 Readiness tetap observasi.** Tidak ada hard gate baru sampai ada data.

### Jalur C — Rilis berversi dan daftar rilis (G6, G7, G11)

Membangun KD-P3 (ADR-054) dengan tambahan versioning:

- **C1 Halaman "Rilis" per Workspace:** **Rilis berjalan**, **Siap masuk rilis** (Feature dengan Keputusan Rilis disetujui yang belum masuk Rilis), **Di Production** (G6), **Riwayat**.
- **C2 Versi otomatis (K1/K2).** Server memberi nomor **CalVer `YYYY.MM.N`** unik per Workspace (N berurut per bulan); tidak bisa diketik manusia atau agent. Nomor rencana terbentuk saat Rilis dibuat dan **dikunci saat PO menyetujui**. Menggantikan input versi manual di AC-6.1 QA-KPI-DATA (perlu D10 di `solution.md`).
- **C3 Versi mengalir ke hilir.** Bug `production` memilih versi tempat ditemukan; tiket user bisa mencatat versi pelapor.
- **C4 Catatan rilis otomatis** dari judul Feature dan Bug terverifikasi dalam Rilis.

### Jalur D — Terhubung ke kode dan pipeline (G4, G12)

- **D1–D2 (ditunda, K4/K5):** tautan PR/CI ke subtask dan event deploy dari pipeline sebagai bukti. Menunggu pipeline produk.
- **D3 Metrik di Leader Hub** (dihitung server, dengan periode, jumlah data, dan status kelengkapan sesuai §7 "Data Legacy"): waktu tunggu dan lama review (A1), frekuensi rilis, rilis dengan bug produksi, waktu pemulihan bug produksi, lead time Feature.

### Jalur F — Kontrol perubahan scope setelah dikerjakan (G10, K8)

Perubahan tetap boleh, tetapi tidak boleh diam-diam:

- **F1 Terlihat dan beralasan.** Bila Requirement/AC berubah setelah ada subtask tertaut yang sudah `in_progress` atau lebih, PO wajib mengisi alasan; perubahan judul/deskripsi Requirement juga masuk Activity.
- **F2 Diberi tahu.** Pelaksana Dev dan QA subtask tertaut menerima notifikasi "Scope berubah".
- **F3 Ditandai di halaman kerja.** Banner "Scope berubah sejak dikerjakan" sampai pelaksana menekan "Sudah dibaca"; AC baru bertanda Baru dan belum dicek.
- **F4 Tidak lolos tanpa dicek.** Subtask `in_review` yang mendapat AC baru tidak bisa disetujui sampai Developer mencentang AC itu (atau QA mengembalikan dengan `changes_requested`).
- **F5 Ukur.** Jumlah perubahan scope setelah mulai per Feature tampil di Leader Hub (indikator kualitas refinement, bukan skor individu).

### Jalur G — Skema Production: UAT staging, deploy, smoke, Live (G13, menggantikan F4 per Feature)

Usulan ini memindahkan deploy dan smoke F4 ke **level Rilis** (K9), karena yang di-deploy ke Production adalah satu versi berisi beberapa Feature.

```mermaid
flowchart LR
    QA["Uji QA per subtask (dev/test)"] --> UAT["UAT + regresi di staging"]
    UAT -- gagal: bug ke Developer --> QA
    UAT --> GO["Go/No-Go QA koordinator"]
    GO --> PO["Persetujuan PO (versi dikunci)"]
    PO --> DEP["Catat deploy ke Production"]
    DEP --> SMK["Smoke test produksi (≤ 60 menit)"]
    SMK -- lulus --> LIVE["Live + masa pantau 48 jam"]
    SMK -- gagal --> DEC{"Rollback atau hotfix"}
    DEC -- hotfix: Rilis baru --> UAT
```

- **G1 Environment per Workspace:** daftar tetap (mis. Staging, Production) menggantikan teks bebas `environment` di siklus uji.
- **G2 Tanda Test Case:** `regresi` dan `smoke`.
- **G3 Siklus uji bertipe:** QA (per Feature), UAT/regresi (per Rilis, staging; QA regresi + PO penerimaan bisnis, K10), Smoke (per Rilis, Production). Hasil imutabel.
- **G4 Catat deploy per Rilis (K11):** ditolak bila build/versi beda dari yang lulus UAT dan disetujui PO. Manual sampai ada pipeline.
- **G5 Smoke + keputusan:** lulus → Rilis dan Feature-nya Live; gagal → rollback atau hotfix beralasan. Hotfix = Rilis berikutnya berlabel Hotfix (K13), wajib regresi singkat di staging.
- **G6 Daftar "Di Production":** setiap Feature yang Live, versi tempat ia keluar, tanggal Live, bug produksi terbuka, status pantau.
- **G7 Masa pantau:** hitung mundur dan bug produksi selama masa itu (mengisi SIMPLE-UI P8b).
- **G8 Rilis sebagian.** Satu Rilis berisi banyak Feature; temuan kritis pada sebagian Feature tidak harus menggagalkan seluruh Rilis. Status per Feature di dalam Rilis: `Disertakan`, `Ditarik` (dikeluarkan sebelum deploy), `Ditahan` (kode sudah di Production tetapi dimatikan), `Live`.
  - **Ditemukan sebelum deploy** (UAT staging atau Go/No-Go): PO atau QA koordinator **menarik** Feature dari Rilis dengan alasan. Feature kembali ke "Siap masuk rilis" bersama bug kritisnya. Build berubah, jadi **regresi di staging diulang** untuk build tanpa Feature itu, dan persetujuan PO lama gugur lalu diulang. Nomor versi tetap (belum dirilis).
  - **Ditemukan saat smoke produksi**: tiga pilihan beralasan — (1) **rollback** seluruh Rilis; (2) **tahan** Feature yang bermasalah bila bisa dimatikan di Production (feature toggle/konfigurasi; bukti wajib), Feature lain menjadi Live; (3) **hotfix** di Rilis berikutnya. Pilihan (2) hanya tersedia bila Workspace menyatakan produk punya mekanisme mematikan Feature (K15); tanpa itu, kode yang aktif di Production tidak boleh ditandai "tidak Live".
  - Feature yang Ditarik/Ditahan tidak tampil Live di "Di Production", tidak masuk catatan rilis versi itu, dan disarankan masuk Rilis berikutnya setelah bug kritisnya terverifikasi. Metrik rilis menandai Rilis sebagian.
- Tahap UAT/deploy/smoke aktif per Workspace, default aktif (K12).

Aturan pengetesan di Production:

- Hanya Test Case bertanda smoke: singkat, dan tidak membuat atau mengubah data pasien/pelanggan nyata. Pakai akun uji khusus Production yang disetujui Owner, atau verifikasi baca-saja (K14).
- Dibatasi waktu (mis. ≤ 60 menit setelah deploy) supaya keputusan rollback cepat.
- Temuan smoke langsung menjadi bug `production` tertaut versi; severity dinilai QA.

### Jalur E — Konsistensi Tiket dan Bug (G8)

- **E1 (opsional, K6):** halaman Tiket lintas Workspace seperti Bug Hub. Data tetap per Workspace; hanya tampilan.

## 4. Urutan dan ketergantungan

| Urutan | Fase              | Isi                                                                                    | Bergantung     | Perkiraan WRA | Jalur                                         |
| ------ | ----------------- | -------------------------------------------------------------------------------------- | -------------- | ------------- | --------------------------------------------- |
| 1      | **A1**            | Mulai review + tarik kembali + event putaran review                                    | —              | 7–8/16        | Standar, Tier 2 (`policies/**`) + ADR         |
| 2      | **F1–F4**         | Kontrol perubahan scope setelah dikerjakan                                             | K8             | 6–7/16        | Standar                                       |
| 3      | **KD-P2**         | Sudah direncanakan di QA-KPI-DATA                                                      | KD-P1          | 7/16          | Sesuai QA-KPI-DATA                            |
| 4      | **KD-P3 + C1–C2** | Rilis per Workspace + halaman Rilis + versi otomatis                                   | KD-P2          | 9–10/16       | Standar, perubahan solution QA-KPI-DATA (D10) |
| 5      | **A2 + D3 + F5**  | Umur antrean, metrik rilis, perubahan scope di Leader Hub                              | A1, F1, KD-P3  | 5/16          | Quick/Standar                                 |
| 6      | **B1–B2**         | Usulan AC dan tanda refinement                                                         | —              | 6/16          | Standar                                       |
| 7      | **C3–C4**         | Versi di bug/tiket + catatan rilis                                                     | KD-P3          | 4/16          | Quick                                         |
| 8      | **G1–G3**         | Environment per Workspace, tanda regresi/smoke, siklus uji bertipe                     | KD-P3, K9–K12  | 9/16          | Standar + ADR (menggantikan F4 fase a)        |
| 9      | **G4–G8**         | Catat deploy, smoke + Live/rollback/hotfix, Rilis sebagian, Di Production, masa pantau | G1–G3, K13–K15 | 10–11/16      | Standar + ADR (F4 fase b–c)                   |
| 10     | **D1–D2**         | Integrasi GitHub/CI/deploy — ditunda sampai ada pipeline (G12)                         | KD-P3, K5      | 10+/16        | Standar, Tier 2 (env/secret)                  |
| 11     | **A3, E1**        | Review berbasis risiko; Tiket lintas Workspace                                         | data A1; K6    | 8/16; 3/16    | Butuh keputusan                               |

A1, F1–F4, dan B1 tidak bergantung pada QA-KPI-DATA dan bisa berjalan paralel dengan KD-P2. KD-P3 dan Jalur G perlu dikoordinasikan dengan pemilik QA-KPI-DATA dan F4.

## 5. Keputusan

| ID  | Pertanyaan                                                                                                | Opsi                                                                                                                   | Rekomendasi / keputusan                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| K1  | Format versi                                                                                              | (a) CalVer `YYYY.MM.N`; (b) SemVer otomatis                                                                            | **Diputuskan: (a)** — Owner 2026-12-19                                                                                               |
| K2  | Kapan nomor terbentuk                                                                                     | (a) nomor rencana saat Rilis dibuat, dikunci saat persetujuan PO; (b) hanya saat `released_at`                         | **Diputuskan: (a)** — Owner 2026-12-19                                                                                               |
| K3  | Tarik kembali oleh Developer                                                                              | (a) boleh sebelum "Mulai review"; (b) tidak sama sekali                                                                | **Diputuskan: (a)** — Owner 2026-12-19                                                                                               |
| K4  | Pipeline deploy                                                                                           | —                                                                                                                      | **Belum ada pipeline** (Owner 2026-12-19). D1–D2 ditunda; deploy dan tanggal rilis dicatat manual                                    |
| K5  | Penyedia pipeline saat nanti ada                                                                          | GitHub Actions / GitLab / lainnya                                                                                      | **Diputuskan:** ditentukan saat pipeline ada, sebelum fase 10 — Owner 2026-12-19                                                     |
| K6  | Tiket lintas Workspace; akses Dev/Support ke halaman Rilis                                                | ya / tidak                                                                                                             | **Diputuskan:** Tiket lintas Workspace: ya bila ada akun multi-Workspace; Dev baca Rilis: ya; Support: versi saja — Owner 2026-12-19 |
| K7  | Review berbasis risiko (A3)                                                                               | (a) evaluasi setelah 1 bulan data A1; (b) tidak                                                                        | **Diputuskan:** (a) — Owner 2026-12-19                                                                                               |
| K8  | Kontrol perubahan scope (Jalur F)                                                                         | (a) boleh berubah, wajib alasan + notifikasi + AC baru wajib dicek; (b) kunci Requirement setelah dimulai; (c) biarkan | **Diputuskan:** (a) — Owner 2026-12-19                                                                                               |
| K9  | Deploy dan smoke per Rilis atau per Feature (F4 asli)                                                     | (a) per Rilis; (b) per Feature                                                                                         | **Diputuskan:** (a) — Owner 2026-12-19                                                                                               |
| K10 | UAT staging dijalankan siapa (= F4 K5)                                                                    | QA regresi + PO penerimaan bisnis / QA saja                                                                            | **Diputuskan:** QA regresi + PO penerimaan bisnis — Owner 2026-12-19                                                                 |
| K11 | Catat deploy oleh siapa (= F4 K6)                                                                         | Developer / Owner/Admin / QA koordinator                                                                               | **Diputuskan:** Developer atau Owner/Admin, terlihat oleh QA koordinator — Owner 2026-12-19                                          |
| K12 | Tahap UAT/deploy/smoke wajib atau per Workspace (= F4 K7)                                                 | wajib / per Workspace                                                                                                  | **Diputuskan:** Per Workspace, default aktif — Owner 2026-12-19                                                                      |
| K13 | Penomoran hotfix                                                                                          | (a) urutan berikutnya berlabel Hotfix (`2027.01.3`); (b) sub-nomor (`2027.01.2.1`)                                     | **Diputuskan:** (a) — Owner 2026-12-19                                                                                               |
| K14 | Akun uji di Production                                                                                    | (a) akun uji khusus disetujui Owner; (b) hanya cek baca-saja                                                           | **Diputuskan:** (a) bila produk mengizinkan; selain itu (b) — Owner 2026-12-19                                                       |
| K15 | Apakah produk punya cara mematikan Feature di Production tanpa deploy ulang (feature toggle/konfigurasi)? | ya, per Workspace / tidak                                                                                              | **Terbuka.** Bila tidak, "Ditahan" (G8) tidak tersedia; saat smoke gagal pilihannya rollback atau hotfix                             |

## 6. Desain UI

Sumber: canvas "Alur delivery — tarik kembali, perubahan scope, Rilis berversi" (privat, bukan acuan resmi). Gambar dan sumber `.dc.html` ada di [`delivery-flow-modernization/design/`](delivery-flow-modernization/design/README.md). Semua data di layar adalah contoh.

### A1 — Developer: tarik kembali sebelum review

Kartu "Menunggu review QA" dengan umur kirim, reviewer, dan tombol **Tarik kembali** (alasan wajib). Setelah QA menekan Mulai review, kartu menjadi "Sedang direview QA" tanpa tombol dan mengarahkan ke Diskusi. Aktivitas mencatat kirim, tarik kembali, kirim ulang, dan mulai review.

![Developer — Tarik kembali sebelum review](delivery-flow-modernization/design/01-dev-tarik-kembali.webp)

### A1/A2/F4 — QA: Mulai review dan umur antrean

Tugas Saya QA diurutkan dari yang paling lama menunggu, dengan label umur dan tanda lewat batas. Tombol **Mulai review**. Saat PO menambah AC baru, Setujui nonaktif dengan alasannya; Minta perbaikan tetap aktif.

![QA — Mulai review dan umur antrean](delivery-flow-modernization/design/02-qa-mulai-review.webp)

### F1/B1 — PO: ubah AC setelah dikerjakan

Form menampilkan subtask yang sedang dikerjakan, **Alasan perubahan (wajib)**, dan dampaknya. Panel kanan: "Ditinjau bersama" dan **Usulan AC** dari Developer/QA.

![PO — Ubah AC setelah dikerjakan](delivery-flow-modernization/design/03-po-ubah-ac-setelah-dikerjakan.webp)

### F2/F3 — Developer: scope berubah

Banner perubahan dengan pengubah, alasan, dan dampak ke review; tombol **Sudah dibaca**; AC baru bertanda Baru; notifikasi di lonceng.

![Developer — Scope berubah](delivery-flow-modernization/design/04-dev-scope-berubah.webp)

### C1/C2 — Halaman Rilis

Rilis berjalan (versi CalVer berlabel "Nomor rencana"), Siap masuk rilis, dan Riwayat dengan gate dan bug produksi. Buat rilis tanpa kolom versi.

![Halaman Rilis](delivery-flow-modernization/design/05-rilis-daftar.webp)

### C2/C4 — Detail Rilis berversi

Go/No-Go QA koordinator → Setujui rilis (mengunci versi) → Catat tanggal rilis; Feature dan readiness; catatan rilis otomatis.

![Detail Rilis berversi](delivery-flow-modernization/design/06-rilis-detail-versi.webp)

### G6/G7 — Di Production

Versi yang sedang di Production, waktu Live, masa pantau, bug produksi terbuka, dan daftar setiap Feature yang Live beserta versi tempat ia keluar.

![Rilis — Di Production](delivery-flow-modernization/design/07-rilis-di-production.webp)

### G3/G4 — UAT staging lulus → Catat deploy

Tahap rilis dari UAT staging sampai Live; form catat deploy manual (versi terkunci, build, waktu, bukti) dengan contoh penolakan saat build beda dari yang lulus UAT.

![Rilis — Catat deploy ke Production](delivery-flow-modernization/design/08-rilis-catat-deploy.webp)

### G5 — Smoke test produksi + rollback/hotfix

Test Case bertanda smoke dengan batas waktu dan akun uji; kegagalan langsung menjadi bug produksi; keputusan rollback atau hotfix dengan alasan wajib. Semua lulus → "Tandai Live".

![Smoke test produksi](delivery-flow-modernization/design/09-smoke-test-produksi.webp)

### A2/D3/F5 — Leader Hub: alur delivery

Antrean review, perubahan scope per Feature, dan metrik rilis. Metrik yang datanya belum cukup ditampilkan "Data belum cukup", bukan angka.

![Leader Hub — alur delivery](delivery-flow-modernization/design/10-leader-hub-alur-delivery.webp)

## 7. Dampak dan batas

- Tidak mengubah: Keputusan Rilis per Feature (`RELEASE-002`), QA Sign-off, hasil uji imutabel, kepemilikan planning (ADR-010), larangan agent menulis angka rilis (`AI-021`).
- Mengubah aturan: A1 (transisi `in_review → in_progress` untuk Developer pelaksana dengan syarat), butir F4 Jalur F (approve tertahan oleh AC baru), A3, dan Jalur G (tahap rilis baru) — masing-masing butuh ADR; A1 dan A3 masuk Tier 2.
- Migrasi aditif: event putaran review (A1), kolom versi di `releases` (C2), environment per Workspace, tanda Test Case, tipe siklus uji, catatan deploy (G), tautan PR (D1).
- Rilis sebagian (G8) menambah status per Feature di `release_features` dan alasan wajib untuk tarik/tahan.
- Dokumen yang ikut berubah: `2_WORKFLOW_AND_ROLES.md` §4, §6, §7; `docs/features/QA-KPI-DATA/solution.md` (D10 versioning); `QLICKHUB_FOLLOWUP_F1_F4_PLAN.md` §F4 (pindah ke level Rilis); ADR baru untuk A1, Jalur F, Jalur G.
