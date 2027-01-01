# ADR-064 — Every application change names its Test Cases

- **Status:** Accepted — berlaku saat PR ini di-merge dengan label `owner-approved`
- **Date:** 2027-01-01
- **Decision owner:** Owner. Permintaan di chat 2027-01-01: Test Case ditulis di dokumen supaya tidak terlewat di masa depan. Penegakan di CI diusulkan pelaksana dan disetujui Owner di chat 2027-01-01 ("setuju")
- **Policy IDs:** `TEST-002`, `SDLC-002`, `QA-001`

## Context

Perbaikan di PR #294, #296, #302, dan #305 punya tes otomatis, tetapi tidak satu pun punya Test Case yang bisa
dijalankan QA di Qlick Hub. Tidak ada yang mengingatkan, karena SDLC hanya menuntut bukti tes, bukan Test Case.

## Decision

1. Test Case aplikasi ini ditulis di `docs/test-cases`, dengan satu sumber. Berkas impor CSV dibuat dari sana.
2. Setiap perubahan kode aplikasi menulis baris `**Test Case:**` di Quick Card atau `testing.md` Feature: ID dari
   katalog, atau `Tidak perlu — ` diikuti alasannya. CI menolak PR yang tidak menjawabnya.
3. Test Case yang memeriksa aturan di server dan tidak bisa dicoba dari layar ditandai **Otomatis** dan menyebut
   tesnya. QA tidak menjalankannya dengan alat API. Pemeriksaan gagal bila tes itu hilang atau berganti nama.
4. Test Case di Qlick Hub tetap milik QA (`QA-001`): QA yang mengimpor, memilih Acceptance Criteria, dan
   mengaktifkan.

## Alternatives and consequences

- Hanya mengandalkan template tanpa pemeriksaan ditolak: itulah keadaan sebelumnya.
- CSV sebagai sumber ditolak: sulit dibaca dan ditinjau di PR.
- PR yang sudah terbuka dan mengubah kode aplikasi perlu menambah satu baris setelah aturan ini di-merge.
- Aturan ini memastikan pertanyaannya dijawab. Ketepatan isi Test Case tetap ditinjau manusia.
- Fitur lama belum masuk katalog; ditambahkan saat fiturnya diubah lagi.
- Katalog tidak tersambung otomatis ke Qlick Hub, jadi impor dijalankan QA setelah katalog berubah.
- Rollback: revert PR; tidak ada data yang berubah.
