# REMAINING-WORK — Semua Kerjaan yang Belum Beres, per Fase

**Status:** Di-merge Owner 2026-12-23 23:01 WIB (PR #289). 1.1 sedang dikerjakan; fase lain belum dimulai. Persetujuan per fase mengikuti §12.
**Disusun:** Claude, 2026-12-23 (Asia/Jakarta)
**Baseline:** `main` @ `58c34116` (setelah PR #288); 0 PR terbuka, 34 item terbuka di `TODO.md`
**Jalur SDLC:** Program. Setiap butir tetap memakai Quick Card atau folder Feature sendiri (`SDLC-001`, `SDLC-002`).

Dokumen ini payung urutan kerja. Ia bukan policy dan tidak memberi izin mengubah kode atau data. Detail tetap di plan masing-masing.

## 1. Ringkasan

| Fase  | Tujuan                                | PR  | Migrasi Production | Bergantung pada                |
| ----- | ------------------------------------- | --- | ------------------ | ------------------------------ |
| **0** | Uji dan tutup yang sudah live         | 1   | Tidak              | —                              |
| **1** | Tutup celah aturan yang sudah live    | 5   | Dicek di breakdown | —                              |
| **2** | Perubahan scope tidak lagi diam-diam  | 3   | Ya                 | —                              |
| **3** | SLA tiket yang bisa diatur di setting | 4   | Ya                 | Pengingat Supabase aktif (3.3) |
| **4** | Beban kerja per orang dan Lead dev    | 3   | Ya (Lead)          | Gambar disetujui (4.1)         |
| **5** | Serah-terima Developer ke QA terukur  | 3   | Ya                 | Fase 2 (halaman yang sama)     |
| **6** | Rilis sampai Production               | 5   | Ya                 | 1.2                            |
| **7** | Rapikan teknis dan tambahan kecil     | 7   | Sebagian           | Bisa diselipkan di antara fase |

Jumlah PR adalah perkiraan. Skor WRA dihitung di breakdown tiap butir.

```mermaid
flowchart LR
    F0["0 Uji dan tutup"] --> F1["1 Celah aturan"]
    F1 --> F2["2 Perubahan scope"]
    F2 --> F3["3 SLA tiket"]
    F3 --> F4["4 Beban kerja + Lead"]
    F4 --> F5["5 Serah-terima"]
    F5 --> F6["6 Rilis ke Production"]
    F1 -. versi otomatis .-> F6
    F0 -. pengingat Supabase .-> F3
    F7["7 Rapikan teknis"] -. diselipkan .-> F3
```

**Alasan urutan:** fase 1 dan 2 lebih dulu karena masalahnya terjadi di aplikasi yang sedang dipakai. Fase 6 terakhir karena paling besar dan produk belum punya pipeline deploy.

## 2. Keputusan yang dipakai

| Hal                             | Keputusan                                                                                                                                                      | Kapan             |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Impor Test Case                 | Hanya QA                                                                                                                                                       | Owner, 2026-12-23 |
| SLA                             | Diatur di Pengaturan Workspace (§6)                                                                                                                            | Owner, 2026-12-23 |
| F3 K3, K4 (Brief)               | PO yang sama menyetujui ulang; Brief yang sudah dirilis dikunci dan tambahannya jadi Feature baru                                                              | Owner, 2026-12-23 |
| Lead dev                        | Penanda pada keanggotaan Developer per Workspace, bukan peran baru; satu orang bisa Lead di beberapa Workspace (§7)                                            | Owner, 2026-12-23 |
| F4 K5–K7 (UAT, deploy, smoke)   | Sudah diputuskan sebagai K10–K12 di [DELIVERY-FLOW-MODERNIZATION](DELIVERY_FLOW_MODERNIZATION_PLAN.md); deploy dan smoke per **Rilis**, bukan per Feature (K9) | Owner, 2026-12-19 |
| Versi rilis                     | Otomatis `YYYY.MM.N`, dikunci saat PO menyetujui (K1, K2)                                                                                                      | Owner, 2026-12-19 |
| Perubahan AC setelah dikerjakan | Boleh, dengan alasan, notifikasi, dan AC baru wajib dicek (K8)                                                                                                 | Owner, 2026-12-19 |

**Masih perlu keputusan Owner:**

| ID   | Pertanyaan                                                                                                      | Rekomendasi                                                                    | Dibutuhkan sebelum |
| ---- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------ |
| RW-1 | Tahap UAT, deploy, dan smoke: tetap default aktif (K12, 2026-12-19) atau default mati (usulan chat 2026-12-23)? | Tetap default aktif. Usulan default mati dibuat tanpa melihat K12.             | Fase 6             |
| RW-2 | K15: produk bisa mematikan satu Feature di Production tanpa deploy ulang?                                       | Jawaban Owner. Bila tidak, pilihan saat smoke gagal hanya rollback atau hotfix | 6.4                |
| RW-3 | Gambar Detail per orang (layar 7 dan 8, ROLE-WORKLOAD)                                                          | Owner memeriksa gambarnya                                                      | 4.1                |
| RW-4 | `TaskDetailDrawer` dipensiunkan (D1–D4)                                                                         | Sesuai rekomendasi rencananya                                                  | 7.1                |
| RW-5 | Item lama di §11: ditutup atau dipertahankan?                                                                   | Tutup                                                                          | Fase 0             |
| RW-6 | BS-1: QA tetap membaca semua bug Workspace, atau hanya bug di Feature miliknya?                                 | Tetap semua. Bila dipersempit, QA tanpa Subtask tidak bisa menriase bug baru   | Fase 0             |

## 3. Fase 0 — Uji dan tutup yang sudah live

Tidak ada fitur baru. Hasilnya: status di `TODO.md` sama dengan keadaan sebenarnya.

| ID  | Isi                                                                                                                                                                                               | Pelaksana             | Selesai bila                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------- |
| 0.1 | Selesai 2026-12-23: uji melengkapi dan mengaktifkan draf lulus di Production dengan akun QA, dan 15 draf lainnya sudah dilengkapi. Sisa: QA memeriksa isi 16 Test Case, lalu mengaktifkan 15 draf | QA                    | 16 Test Case aktif atau dihapus QA                            |
| 0.2 | Uji singkat fitur yang baru live: sesi saat jaringan putus (#287), deskripsi 20.000 karakter (#277), Rilis per produk dan data KPI (#217, #274, #275)                                             | Claude                | Hasil tercatat di `release.md` tiap Feature                   |
| 0.3 | Buat satu Feature uji `[UJI]` lengkap dengan Brief dan AC, lalu uji QA-DESK-SIMPLIFY dan penolakan sign-off (RELEASE-DEADLOCK A1). Keduanya tertahan karena Feature uji belum ada                 | Claude                | Kedua Feature punya bukti E4                                  |
| 0.4 | UAT Laporan Saya (QA, PO), Beban kerja, dan Laporan tim                                                                                                                                           | Owner, QA, PO         | Orang yang labelnya terasa salah dicatat                      |
| 0.5 | Aktifkan pengingat: `CRON_SECRET` di Vercel, lalu dua job Supabase (deadline harian dan akses sementara yang berakhir). Langkah: [Deployment](../DEPLOYMENT_AND_ENVIRONMENTS.md)                  | Owner, dipandu Claude | Pemanggilan manual menjawab 200 dan satu run terjadwal sukses |
| 0.6 | Rapikan data: 12 Subtask tanpa effort, libur 25 Des, Subtask uji `[UJI F1F2]`                                                                                                                     | Owner atau PO         | Label Beban kerja tidak lagi dipengaruhi data uji             |
| 0.7 | UAT MCP dari client nyata; lihat satu kali generate Task AI di Production                                                                                                                         | Claude dan Owner      | Hasil tercatat                                                |
| 0.8 | Satu PR dokumen: perbarui `TODO.md`, lalu ajukan daftar G6 di §11 untuk ditutup sekaligus                                                                                                         | Claude                | Item yang tinggal gerbang tidak lagi terbuka                  |

## 4. Fase 1 — Tutup celah aturan yang sudah live

| ID  | Isi                                                                                                                                                                                                                                        | Selesai bila                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | **Impor Test Case hanya QA.** Mode _update_ membuat revisi baru yang perlu diuji ulang. Impor dan `create_test_case` lewat MCP tidak lagi menghasilkan Test Case aktif tanpa AC. Memperbarui ADR-001 butir 4 dan menutup gap ADR-057       | PO, Admin, dan Owner ditolak server; hasil lulus lama tidak berlaku setelah isi berubah; tanpa AC selalu menjadi draf                 |
| 1.2 | **Versi rilis otomatis.** Kode sekarang masih mewajibkan versi diketik (`packages/contracts/src/release.ts`), berbeda dari K1/K2                                                                                                           | Server memberi `YYYY.MM.N`, unik saat dua Rilis dibuat bersamaan, terkunci setelah PO menyetujui, dan tidak bisa diisi agent          |
| 1.3 | **QA diberi tahu** saat PO meminta revisi atau mengarsipkan Test Case, dan **arsip diperbaiki**: mengarsipkan Test Case aktif sekarang selalu gagal karena constraint `ck_test_case_versions_publication` (ditemukan saat mengerjakan 1.1) | Notifikasi tersimpan untuk QA terkait dan membuka Test Case itu; pelakunya sendiri tidak diberi tahu; Test Case aktif bisa diarsipkan |
| 1.4 | PR #290 (sesi lain). **Daftar Test Case dalam satu permintaan.** Halaman Subtask QA memanggil dua permintaan per Test Case, jadi 16 Test Case mudah menghabiskan kuota 100 permintaan per 5 menit yang dipakai bersama satu IP             | Jumlah permintaan tidak bertambah seiring jumlah Test Case                                                                            |
| 1.5 | PR #290 (sesi lain). Tombol "Coba Lagi" di halaman ubah Test Case memuat ulang halaman itu, bukan membuka Tugas Saya                                                                                                                       | Diuji saat pemuatan gagal                                                                                                             |

1.2 didahulukan dari fase 6 supaya versi yang diketik tidak terlanjur menumpuk.

## 5. Fase 2 — Perubahan scope tidak lagi diam-diam

Menggabungkan Jalur F ([DELIVERY-FLOW](DELIVERY_FLOW_MODERNIZATION_PLAN.md)) dan F3 ([F1–F4](QLICKHUB_FOLLOWUP_F1_F4_PLAN.md)), supaya ada satu notifikasi dan satu banner "Scope berubah", bukan dua.

| ID  | Isi                                                                                                                                              | Selesai bila                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| 2.1 | **Requirement dan AC:** alasan wajib bila Subtask terkait sudah dikerjakan; Developer dan QA diberi tahu; banner sampai ditekan "Sudah dibaca"   | Perubahan tanpa alasan ditolak server; perubahan judul dan deskripsi Requirement masuk Aktivitas |
| 2.2 | **AC baru wajib dicek:** Subtask yang menunggu review tidak bisa disetujui sebelum AC baru dicentang Developer                                   | Persetujuan ditolak server; "Minta perbaikan" tetap bisa                                         |
| 2.3 | **Brief:** PO memilih Redaksional atau Scope. Scope kembali minta persetujuan dan membatalkan sign-off QA lama. Brief yang sudah dirilis dikunci | AC-F3.1–AC-F3.4 lulus; server menolak "redaksional" bila isi scope berubah                       |

## 6. Fase 3 — SLA tiket yang bisa diatur

Lanjutan [BUG-INTAKE-SLA](BUG_INTAKE_SLA_PROGRAM_PLAN.md) (SL-P1–P3, RP-P1), ditambah bagian Support di Laporan Saya dan Beban kerja yang menunggu SLA.

| ID  | Isi                                                                                                                                                          | Selesai bila                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| 3.1 | **Setting SLA per Workspace:** aktif atau mati, target per severity, jam kerja atau 24/7, jam mulai dan selesai kerja, batas peringatan, penerima notifikasi | Hanya Owner/Admin bisa mengubah; setiap perubahan tercatat              |
| 3.2 | **Hitungan waktu:** status Aman, Berisiko, atau Lewat SLA di daftar dan detail tiket                                                                         | Hitungan melewati hari libur dan jeda "Menunggu info user" dengan benar |
| 3.3 | **Notifikasi** saat hampir dan sudah lewat batas. Butuh job Supabase, jadi 0.5 harus selesai dulu                                                            | Tidak ada notifikasi ganda; tetap jalan tanpa browser terbuka           |
| 3.4 | **Laporan:** kepatuhan SLA dan bug per sumber di Leader Hub; bagian Support di Laporan Saya dan Beban kerja                                                  | Angka cocok dengan daftar tiketnya                                      |

**Nilai awal** (jam kerja 09.00–17.00 WIB, peringatan di 75%; bisa diubah di setting):

| Severity | Respons      | Selesai       |
| -------- | ------------ | ------------- |
| Critical | 1 jam kerja  | 1 hari kerja  |
| Major    | 4 jam kerja  | 3 hari kerja  |
| Minor    | 1 hari kerja | 10 hari kerja |
| Trivial  | 2 hari kerja | 20 hari kerja |

**Aturan tetap, tidak bisa diatur:**

- Tiket memakai target yang berlaku saat tiket masuk. Perubahan setting hanya berlaku untuk tiket berikutnya.
- Bila severity berubah saat triase, target mengikuti severity baru, dihitung dari jam tiket masuk.
- Respons berhenti di triase pertama. Selesai berarti perbaikan terverifikasi di Production atau tiket ditutup dengan alasan (D6).
- Hari kerja dan libur memakai Kalender Kerja yang sudah ada; yang ditambah hanya jam kerjanya.

## 7. Fase 4 — Beban kerja per orang dan Lead dev

| ID  | Isi                                                                                                                                 | Selesai bila                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 4.1 | **Detail per orang** (ROLE-WORKLOAD P2b)                                                                                            | Angkanya sama dengan tabel Beban kerja; hanya Owner/Admin yang memimpin Workspace itu bisa membuka |
| 4.2 | **Antrean PO dan "Perlu tindakanmu"** (ROLE-WORKLOAD P3)                                                                            | Jumlah antrean sama dengan isi daftarnya                                                           |
| 4.3 | **Lead dev:** penanda per Workspace, diberikan Owner/Admin. Butuh ADR karena mengubah siapa yang boleh menugaskan dan melihat beban | Hak berlaku hanya di Workspace tempat ia Lead dan hilang saat penandanya dicabut                   |
| 4.4 | **Tinjau angka** batas 80%, 60%, dan 2 hari memakai data nyata (WL-5), sekitar 20 Jan–3 Feb 2027                                    | Angka dipertahankan atau diubah dengan alasan                                                      |

| Lead dev boleh                                         | Lead dev tidak boleh             |
| ------------------------------------------------------ | -------------------------------- |
| Melihat beban Developer di Workspace itu               | Menyetujui Brief                 |
| Menugaskan, melepas, dan mengalihkan Subtask Developer | Memberi sign-off QA              |
| Menangani hambatan Subtask Developer                   | Memutuskan rilis                 |
|                                                        | Mengubah anggota atau pengaturan |

## 8. Fase 5 — Serah-terima Developer ke QA terukur

Yang sudah ada hanya umur review tertua per QA di Beban kerja (#284). Sisanya belum ada di kode.

| ID  | Isi                                                                                                                                   | Selesai bila                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 5.1 | **Mulai review dan Tarik kembali** (A1). Developer bisa menarik kiriman selama QA belum menekan "Mulai review". Butuh ADR             | Dua orang menekan bersamaan tidak menghasilkan status ganda; alasan wajib |
| 5.2 | **Umur antrean** di Tugas Saya QA, waktu tunggu dan lama review, serta jumlah perubahan scope per Feature di Leader Hub (sisa A2, F5) | Angka dihitung server; data yang belum cukup disebut belum cukup          |
| 5.3 | **Usulan AC** dari Developer dan QA, diterima atau ditolak PO, dan tanda "Ditinjau bersama" (B1, B2)                                  | Hanya PO, Owner, dan Admin yang mengubah AC; riwayat usulan tersimpan     |

## 9. Fase 6 — Rilis sampai Production

Jalur C3–C4, D3, dan G di [DELIVERY-FLOW](DELIVERY_FLOW_MODERNIZATION_PLAN.md). Fase ini menggantikan F4 per Feature, SIMPLE-UI P7–P8, dan LEADER-PIPELINE-HUB P7.

| ID  | Isi                                                                                                                 | Selesai bila                                             |
| --- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 6.1 | Versi di tiket; catatan rilis otomatis (bug sudah bisa menunjuk Rilis sejak #275)                                   | Catatan rilis hanya memuat Feature yang benar-benar ikut |
| 6.2 | Daftar environment per Workspace, tanda regresi dan smoke di Test Case, siklus uji UAT dan smoke (G1–G3). Butuh ADR | Hasil siklus lama tidak berubah                          |
| 6.3 | Catat deploy, smoke test, lalu Live, rollback, atau hotfix (G4, G5)                                                 | Deploy dengan versi yang tidak disetujui ditolak server  |
| 6.4 | Daftar "Di Production", masa pantau 48 jam, dan rilis sebagian (G6–G8)                                              | Feature yang ditarik tidak tampil Live                   |
| 6.5 | Metrik rilis di Leader Hub (D3)                                                                                     | Ada periode, jumlah data, dan status kelengkapan         |

## 10. Fase 7 — Rapikan teknis dan tambahan kecil

| ID  | Isi                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 7.1 | `/work/features/<id-subtask>` dialihkan ke halaman Subtask (R1)                                                                    |
| 7.2 | Hapus layout drawer dan mode Subtask dari `TaskDetailDrawer.tsx` yang kini 2.264 baris (R2)                                        |
| 7.3 | Halaman Feature punya komponen sendiri dan `TaskDetailDrawer` dihapus (R3). Butuh desain disetujui                                 |
| 7.4 | Isi 58 baris Gap di [matriks E2E](../features/E2E-BROWSER-COVERAGE/coverage.md), mulai dari akses, isolasi Workspace, dan sesi     |
| 7.5 | Realtime sampai ke semua instance server (`realtimeEventBus.ts` masih di memori; butuh ADR). Ukur pool koneksi sebelum mengubahnya |
| 7.6 | Tiket lintas Workspace, seperti Bug Hub (K6)                                                                                       |
| 7.7 | API tiket untuk sistem luar dengan token integrasi (IN-P1). Tidak menunggu pilihan helpdesk                                        |

## 11. Di luar fase

**Diajukan untuk ditutup sekaligus di 0.8** (sudah live, tinggal gerbang): TASK-READ-ACCESS, SUBTASK-SCHEDULE-WITHIN-FEATURE, FEATURE-REFERENCES-MEDIA, UX-POLISH-AUDIT dan OWNER-ONLY-ADMIN-ROLE, DATA-API-LOCKDOWN, WORK-VISIBILITY, UI-WORKSPACE-REFRESH, BATCH-DELIVERY-TRACE, AUTH-SINGLE-QUERY, LEGACY-AI-GENERATOR-REMOVAL, dan SIMPLE-UI P2a–P4c. Yang belum punya bukti lengkap diuji dulu, tidak langsung ditutup.

**Diusulkan ditutup sebagai tidak dilanjutkan (RW-5):**

| Item                                                          | Alasan                                                                                                         |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| AUTONOMOUS-AGENT-OPERATIONS, AUTONOMOUS-CONTROL-PLANE-DRY-RUN | Hanya usulan (ADR-027 `Proposed`). Alur PR, CI, dan label Owner yang berjalan sekarang sudah mengisi fungsinya |
| AGENT-APPROVAL-ENFORCEMENT-V2 dan issue #1                    | Belum pernah diaktifkan; alasan sama                                                                           |
| SDLC-P1C-KERJAA-OBSERVATION-PILOT                             | Data Production direset 2026-11-06 dan hanya Workspace `essential` yang dicatat tersisa                        |
| PRODUCTION-DATA-RESET-AND-RELEASE-ACCESS                      | Reset selesai; migrasi dijaga gerbang CI                                                                       |

**Hanya bisa oleh Owner:** uji push di HP Android dan iPhone (FIX-MOBILE-WEB-PUSH), hapus atau simpan backup lama (SEC-07), dan verifikasi passkey untuk pembersihan Google Drive (PRODUCTION-DATA-RESET-PRESERVE-IDENTITY).

**Ditunda sampai syaratnya ada:** integrasi GitHub/CI/deploy (menunggu pipeline produk), review berbasis risiko (menunggu satu bulan data 5.1), webhook helpdesk (menunggu nama sistemnya), F1 tawaran geser jadwal.

## 12. Cara jalan

1. Owner menyetujui satu fase di chat. Persetujuan itu dicatat sebagai G0–G3 untuk butir di dalamnya, kecuali butir yang butuh ADR atau gambar: butir itu diajukan lagi sebelum dibangun.
2. Satu butir, satu PR. Sebelum mulai, cek PR terbuka dan `TODO.md` supaya tidak ada dua sesi mengerjakan hal yang sama, seperti #285 dan #286.
3. PR yang membawa migrasi baru di-merge setelah Owner menjalankan migrasinya di Production.
4. Setelah live, butir diuji di Production dengan akun yang sesuai perannya sebelum butir berikutnya di fase itu dianggap selesai.

## 13. Lampiran — 34 item TODO dan tempatnya

| Item                                    | Fase          | Item                                     | Fase            |
| --------------------------------------- | ------------- | ---------------------------------------- | --------------- |
| SINGLE-TEST-CASE-SOURCE                 | 0.1, 1.1, 1.3 | PROD-LATENCY-FOLLOWUP                    | 7.5             |
| TASK-DESCRIPTION-LIMIT                  | 0.2           | DATA-API-LOCKDOWN                        | 0.8             |
| ROLE-WORKLOAD                           | 0.4, 3.4, 4   | BUG-INTAKE-SLA                           | 3, 7.6, 7.7     |
| ROLE-REPORTS                            | 0.4, 3.4      | WORK-VISIBILITY                          | 0.8, 6          |
| QA-KPI-DATA                             | 0.2, 1.2      | SIMPLE-UI-DELIVERY-FLOW                  | 0.8, 6          |
| SESSION-CHECK-RESILIENCE                | 0.2           | UI-WORKSPACE-REFRESH                     | 0.8             |
| E2E-BROWSER-COVERAGE                    | 7.4           | QA-DESK-SIMPLIFY                         | 0.3             |
| TASK-READ-ACCESS                        | 0.8           | RELEASE-DEADLOCK-A1-A2                   | 0.3             |
| SUBTASK-SCHEDULE-WITHIN-FEATURE         | 0.8           | AUTONOMOUS-AGENT-OPERATIONS              | §11             |
| PRODUCT-BRIEF-CHANGE-CONTROL            | 2.3           | AUTONOMOUS-CONTROL-PLANE-DRY-RUN         | §11             |
| FEATURE-REFERENCES-MEDIA                | 0.8           | AGENT-APPROVAL-ENFORCEMENT-V2            | §11             |
| RELEASE-UAT-DEPLOY-SMOKE                | 6             | PRODUCTION-DATA-RESET-AND-RELEASE-ACCESS | §11             |
| PRODUCTION-DATA-RESET-PRESERVE-IDENTITY | §11           | QA-ASSURANCE-S7B-WORKSPACE-ROLLOUT-UI    | 0.8 (cek ulang) |
| QLICKHUB-PRODUCT-MCP                    | 0.7           | QA-ASSURANCE-S6-NOTIFICATION             | 0.8 (cek ulang) |
| FEATURE-SPEC-TASK-AI-TIMEOUT            | 0.7           | SDLC-P1C-KERJAA-OBSERVATION-PILOT        | §11             |
| DEADLINE-REMINDER-CRON                  | 0.5           | FIX-MOBILE-WEB-PUSH-RELIABILITY          | §11             |
| UX-POLISH-AUDIT                         | 0.8           | SEC-07-PRODUCTION-RELEASE                | §11             |
