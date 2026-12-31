# ADR-062 — Feature content follows Feature access on every door

- **Status:** Accepted — berlaku saat PR ini di-merge dengan label `owner-approved`
- **Date:** 2026-12-31
- **Decision owner:** Owner. K6, K7, dan K8 diputuskan di chat 2026-12-27; pengerjaan disetujui 2026-12-31
- **Policy IDs:** `AUTH-013`, `AUTH-016`, `AUTH-011`, `QA-011`
- **Feature:** [TASK-READ-ACCESS](../features/TASK-READ-ACCESS/README.md) Phase 3
- **Melanjutkan:** [ADR-043](ADR-043-TASK-SCOPED-READ-ACCESS.md). **Mengubah:** [ADR-024](ADR-024-WORKLOAD-CONFLICT-AND-CROSS-WORKSPACE-PRIVACY-BOUNDARY.md) butir 3 (Timeline Tim) dan AC-5.7 SIMPLE-UI-DELIVERY-FLOW (baca Spec)

## Context

ADR-043 menutup route per task. Route tingkat Workspace masih hanya memeriksa keanggotaan, sehingga
Developer dan QA yang ditolak di halaman Feature (403) tetap membaca isinya lewat pintu lain: riwayat,
daftar task berfilter, Requirement, dokumen, Spec, Test Case dan hasil uji, matriks keterlacakan,
kesiapan rilis gabungan, dan aliran komentar realtime. Aliran realtime juga sampai ke orang yang sudah
dikeluarkan atau dipindah ke Support selama tab-nya terbuka (RFA-046).

## Decision

1. **Satu aturan (K6).** Isi Feature hanya untuk orang yang boleh membaca Feature itu menurut `AUTH-013`:
   Owner, Admin, dan PO semuanya; Developer dan QA bila memegang Subtask di sana, ditugaskan, atau pelapornya.
   Berlaku sama untuk web, API, dan MCP.
2. **Daftar disaring, rincian ditolak.** Daftar tetap 200 tanpa isi yang tertutup, dan jumlahnya ikut
   disaring. Rincian dijawab 403.
3. **Isi yang dipakai bersama.** Requirement, dokumen, dan Test Case terbaca bila salah satu Feature
   pemakainya terbaca; nama dan hasil uji Feature lain tetap tertutup. Yang tidak dipakai Feature mana pun
   tetap terbaca. Dokumen dan Test Case tetap terbaca oleh pembuatnya, seperti pelapor task.
4. **Menulis mengikuti membaca (K7).** Komentar serta temuan, klarifikasi, posisi, dan masukan kesiapan
   ditolak 403 bila orangnya tidak boleh membaca Feature-nya.
5. **Yang dikirim aplikasi juga mengikuti aturan ini.** Penerima komentar realtime dan notifikasi komentar
   dihitung saat dikirim, bukan saat tersambung. Orang yang disebut tetapi tidak boleh membaca hanya diberi
   tahu bahwa ia disebut, tanpa judul, isi, atau tautan.
6. **Timeline Tim (K8).** Beban, tanggal, dan area terlihat semua anggota. Judul hanya untuk yang berhak.
7. **Pengecualian tetap.** QA membaca semua Bug untuk triase (`QA-011`); tiket mengikuti `AUTH-017`; kerjaan
   terbuka tampil sebagai kartu di antrean, dan halamannya terbuka setelah diambil.

## Alternatives and consequences

- Memasang pemeriksaan sendiri di tiap service ditolak: itulah sebab kebocoran ini. Semua memakai
  `featureContentAccess.ts` dan `taskAccess.ts`.
- Menolak sebutan (`@`) kepada orang tanpa akses ditolak: PO sering menyebut seseorang justru untuk mengajaknya.
- Developer dan QA yang biasa membuka Feature orang lain akan menerima 403. PO memberi akses dengan memberi
  Subtask di Feature itu.
- Biaya: dua sampai empat kueri tambahan per permintaan Developer/QA; Planner tidak terkena. Tanpa migrasi.
- Belum ditutup: daftar Feature yang layak masuk Rilis (`releases/eligible-features`) masih menampilkan judul
  kepada semua QA, karena QA mana pun dapat menyusun Rilis (`RELEASE-005`). Diputuskan bersama K18.
- Rollback: revert PR; tidak ada data yang berubah.
