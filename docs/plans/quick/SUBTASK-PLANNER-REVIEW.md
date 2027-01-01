# QUICK — SUBTASK-PLANNER-REVIEW Keputusan PO dan kirim ulang di halaman Subtask

**Status:** Disetujui
**WRA:** 3/16 — satu halaman web dan satu komponen baru; API, contract, data, migrasi, dan izin tidak berubah
**Applicable Policy IDs:** `FLOW-001`, `FLOW-014`, `AUTH-021`, `UI-001`, `TEST-001`, `TEST-002`, `SDLC-001`

## Problem

- RFA-190: Owner, Admin, dan PO boleh menyetujui, mengembalikan, dan membuka kembali Subtask Developer, dan pesan aplikasi menyuruh mereka membukanya kembali sebelum mengganti pelaksana. Tidak ada layar untuk melakukannya.
- RFA-191: Developer yang Subtask-nya dikembalikan hanya melihat "Kirim ulang ke QA". Server menolak tombol itu dengan 403, karena alur tertulis mewajibkan `changes_requested → in_progress → in_review`. Kerjaannya macet sampai Planner mengubah statusnya.
- Bukti: `workMutationRolesIntegration.test.ts` membuktikan 403 itu di PostgreSQL uji.

## Perubahan

- File/path: `SubtaskReviewCard.tsx` (baru), `SubtaskWorkView.tsx`, `SubtaskWorkPage.tsx` beserta test-nya, `subtask-planner-review.spec.ts`, `workMutationRolesIntegration.test.ts`, `docs/test-cases/ACCESS-AND-ROLES.md`, `TODO.md`.
- Owner, Admin, dan PO mendapat Setujui (dengan konfirmasi), Minta perbaikan (catatan wajib), dan Buka kembali (alasan wajib) di halaman Subtask Developer.
- Subtask selesai dibuka kembali menjadi `in_progress`; Subtask batal menjadi `todo`.
- Developer menekan Mulai perbaikan, lalu Kirim ulang ke QA. Catatan peninjau tetap tampil selama diperbaiki.
- Bukan scope: aturan server, tombol yang sama untuk QA, dan Subtask QA.

## Acceptance Criteria → bukti

| AC                                                                                     | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                     |
| -------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| AC-1 Planner menyetujui atau mengembalikan kerjaan dalam review; catatan wajib diisi   | E2, E4 lokal                    | `SubtaskReviewCard.test.tsx`, `subtask-planner-review.spec.ts`           |
| AC-2 Developer memperbaiki lalu mengirim ulang kerjaan yang dikembalikan               | E3, E4 lokal                    | `workMutationRolesIntegration.test.ts`, `subtask-planner-review.spec.ts` |
| AC-3 Planner membuka kembali Subtask selesai atau batal dengan alasan                  | E3, E4 lokal (selesai)          | `workMutationRolesIntegration.test.ts`, `subtask-planner-review.spec.ts` |
| AC-4 PO dan Admin tidak menyetujui kerjaan sendiri; Dev dan QA tidak melihat kartu ini | E2                              | `SubtaskWorkPage.test.tsx`                                               |

**Test Case:** KRJ-04, KRJ-11, KRJ-12, KRJ-13

## Approval Window

- Task / baseline: SUBTASK-PLANNER-REVIEW @ `be6cfda5`
- Path yang diizinkan: daftar di atas
- Urutan aksi: edit → test di salinan terpisah; push → PR → merge setelah semua cek hijau → periksa Production
- Masa berlaku dan stop condition: sampai PR di-merge dan Production diperiksa; berhenti bila aturan server perlu berubah

**Disetujui:** Owner melalui chat, 2027-01-01 — "setuju", menjawab isi draf, push, PR, dan merge ke `main` setelah semua cek hijau.

## Hasil

- Gagal di `be6cfda5`, lulus sesudah perubahan: sembilan test layar di `SubtaskWorkPage` dan `SubtaskWorkView`. Satu test lama diubah karena mengharapkan tombol yang selalu ditolak server.
- Dua test API baru lulus tanpa perubahan kode server; keduanya menjaga aturan yang dipakai layar ini.
- E2E `subtask-planner-review.spec.ts` lulus di desktop dan ponsel; 26 E2E terkait lulus.
- Suite web 1.256 lulus; build web dan `npm run validate` exit 0. Suite API penuh dijalankan CI karena kode API tidak berubah.
- Gap: membuka kembali Subtask batal hanya dites di API dan komponen; alasan membuka kembali diwajibkan layar, belum server; QA belum punya tombol ini di halaman Subtask Developer; belum diuji di Production; belum ada verifikasi independen.
