# ADR-058 — Only QA imports Test Cases, and every new Test Case starts as a draft

- **Status:** Accepted — berlaku saat PR ini di-merge Owner; SSoT: `QA-001`
- **Date:** 2026-12-23
- **Decision owner:** Owner. Impor hanya untuk QA: chat 2026-12-23 ("ok jalakan"). Isi butir 2–4: [REMAINING-WORK](../plans/REMAINING_WORK_PHASES_PLAN.md) 1.1, di-merge Owner lewat PR #289
- **Feature:** [SINGLE-TEST-CASE-SOURCE](../features/SINGLE-TEST-CASE-SOURCE/README.md)
- **Menggantikan:** [ADR-001](ADR-001-CORE-DOMAIN-AND-COLLABORATION-DECISIONS.md) addendum 2026-08-24 butir 4, dan pembuatan langsung `active` di [ADR-032](ADR-032-AUTO-READINESS-BASELINE-AND-QA-TEST-CASE-LIFECYCLE.md)

## Context

QA menulis Test Case (`QA-001`), tetapi impor spreadsheet masih membuka tiga celah:

- PO, Admin, dan Owner bisa membuat Test Case lewat impor, padahal mereka tidak bisa membuatnya lewat form.
- Mode _update_ mengubah isi Test Case tanpa mengganti revisi aktif. Hasil lulus dari isi lama tetap
  dianggap sah.
- Impor dari Subtask QA dan `create_test_case` dengan `qaSubtaskId` menghasilkan Test Case aktif tanpa
  Acceptance Criterion (AC). AC terkunci setelah aktif, jadi Test Case itu tidak pernah menutup gate rilis.

## Decision

1. Hanya QA yang mengimpor Test Case, di mode buat baru maupun perbarui. Riwayat impor tetap bisa dibaca
   Owner, Admin, PO, dan QA.
2. Setiap Test Case baru berstatus draf, dari form, impor, API, maupun MCP. QA memilih AC, lalu
   mengaktifkannya ([ADR-057](ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md)). Permintaan membuat Test Case
   langsung `active` ditolak (403).
3. Mode perbarui memakai aturan yang sama dengan halaman ubah. Draf mendapat revisi draf baru. Test Case
   aktif yang belum pernah dijalankan diubah di tempat. Yang sudah dijalankan mendapat revisi aktif baru dan
   perlu diuji ulang. Pemetaan AC ikut disalin.
4. Hanya sel yang terisi yang mengubah isi. Baris yang isinya sama dilewati, supaya mengimpor file yang sama
   dua kali tidak meminta uji ulang. Baris yang ditolak tidak membatalkan baris lain.

## Consequences

- Tidak ada migrasi dan bentuk API tidak berubah. Test Case yang sudah ada tidak diubah.
- Klien MCP yang memakai `create_test_case` dengan `qaSubtaskId` kini menerima draf. Langkah berikutnya
  `update_test_case_version_ac`, lalu `update_test_case` dengan `status: active`.
- Sesudah impor, QA memilih AC satu per satu di halaman ubah. Kolom AC di spreadsheet belum didukung.

## Alternatives

- Menerima daftar AC saat membuat Test Case supaya bisa langsung aktif: ditunda, karena menambah kontrak dan
  semua langkahnya sudah tersedia.
- Mengembalikan Test Case aktif menjadi draf saat diperbarui lewat impor: ditolak, karena berbeda dari aturan
  halaman ubah untuk perubahan yang sama.
