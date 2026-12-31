# ADR-063 — Work is changed by the person responsible for it

- **Status:** Proposed — berlaku saat PR ini di-merge dengan label `owner-approved`
- **Date:** 2026-12-31
- **Decision owner:** Owner. K9, K12, dan K13 diputuskan di chat 2026-12-27; draf dikerjakan atas izin Owner 2026-12-31. Butir bertanda † adalah pilihan pelaksana yang menunggu persetujuan Owner
- **Policy IDs:** `AUTH-003`, `AUTH-021`, `AUTH-022`, `FLOW-014`, `AUTH-009`, `QA-001`
- **Feature:** [WORK-MUTATION-ROLES](../features/WORK-MUTATION-ROLES/README.md)
- **Melanjutkan:** [ADR-062](ADR-062-FEATURE-CONTENT-READ-ACCESS.md) (membaca). **Memperketat:** [ADR-015](ADR-015-QA-DIRECT-TEST-CASE-ACTIVATION.md) (draf Test Case)

## Context

Peran dan status sudah diperiksa server, tetapi keterkaitan orang dengan Feature belum. QA mana pun di
Workspace bisa menyetujui kerjaan Developer dan mengubah draf Test Case Feature lain. Jalur "ubah task"
biasa juga lebih longgar daripada jalur resmi: Planner bisa melompatkan kerjaan ke selesai tanpa
peninjauan dan mengganti pelaksana kerjaan yang sudah selesai. Akibatnya nama peninjau dan pelaksana di
riwayat tidak selalu bisa dipertanggungjawabkan.

## Decision

1. **QA bekerja di Feature-nya (K9, `AUTH-021`).** Hanya QA yang memegang Subtask QA yang tidak dibatalkan
   di sebuah Feature yang boleh meninjau kerjaan Developer di sana dan mengubah draf Test Case beserta
   kriterianya. Subtask QA yang sudah selesai tetap memberi hak, karena kerjaan bisa kembali ditinjau.
   Draf yang Requirement-nya belum dipakai Feature mana pun hanya diubah pembuatnya.†
2. **Brief Produk punya satu jalur (`AUTH-021`).** Brief tidak bisa dilepas atau diberi versi lewat jalur
   dokumen biasa, oleh siapa pun; jalur itu melewati riwayat dan baseline.† Melepas dan menautkan dokumen lain
   mengikuti hak baca Feature.
3. **Selesai lewat peninjauan (`FLOW-014`).**† Subtask baru tidak bisa dibuat langsung ditinjau atau selesai.
   Planner hanya bisa menyetujui atau mengembalikan kerjaan Developer yang sedang ditinjau. Memulai,
   mengembalikan ke antrean, dan membatalkan tetap boleh kapan saja.
4. **Pelaksana kerjaan selesai terkunci (`FLOW-014`).** Berlaku di semua jalur; buka kembali dulu untuk
   menggantinya.
5. **Subtask QA hanya untuk anggota QA (`FLOW-014`).** Owner juga tidak bisa mengecualikannya, karena orang
   lain memang tidak bisa menjalankannya (`AUTH-009`). Penugasan lama tidak diubah.
6. **Peran menunggu kerjaan dialihkan (K12, `AUTH-022`).** Peran tidak bisa diubah selama orangnya memegang
   Task atau Bug yang belum selesai, dengan hitungan yang sama seperti mengeluarkan anggota. Berlaku juga
   saat orang yang aksesnya berakhir diundang lagi dengan peran lain. Batas akses tetap boleh diisi; layar
   memperingatkan jumlah kerjaannya, dan nama pelaksana tetap terlihat sesudah aksesnya berakhir.
7. **Izin membuat Task selalu berakhir (K13, `AUTH-003`).** Tanpa tanggal berarti 30 hari; tanggal yang sudah
   lewat ditolak. Izin lama yang tidak bertanggal dihitung berakhir 30 hari sejak terakhir diberikan.†
8. **Pengingat harian ke PO** hanya dipakai orang yang boleh membaca Feature-nya, karena jatahnya satu per hari.

## Alternatives and consequences

- Semua QA tetap boleh meninjau ditolak (K9). Bila QA sebuah Feature berhalangan, PO mengalihkan Subtask QA-nya dulu.
- Migrasi untuk mengisi tanggal izin lama ditolak: menghitungnya saat dibaca memberi hasil yang sama tanpa menyentuh data.
- QA masih bisa membuat draf untuk Requirement Feature lain (`QA-001`, ADR-058), tetapi hanya QA Feature itu yang
  bisa mengubahnya; pembuatnya tetap bisa menghapusnya.
- PO yang biasa langsung menyelesaikan kerjaan Developer harus menunggu kerjaan itu dikirim, atau membatalkannya.
- Biaya: satu kueri tambahan saat QA mengubah Subtask, dua sampai tiga saat mengubah draf. Tanpa migrasi.
- Rollback: revert PR; tidak ada data yang berubah.
