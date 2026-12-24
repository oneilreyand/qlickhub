# ADR-059 — A Bug without a Test Result is verified with sealed evidence

- **Status:** Accepted — berlaku saat PR ini di-merge Owner; SSoT: `QA-008`, `QA-012`, Workflow §6
- **Date:** 2026-12-24
- **Decision owner:** Owner
- **Feature:** [BUG-VERIFY-WITH-EVIDENCE](../features/BUG-VERIFY-WITH-EVIDENCE/README.md)
- **Melengkapi:** [ADR-014](ADR-014-QA-EVIDENCE-EXECUTION-AND-RELEASE-ASSURANCE.md), [ADR-048](ADR-048-BUG-SOURCES-AND-TRIAGE.md), dan aturan Test Case tindak lanjut di [ADR-054](ADR-054-QA-KPI-DATA-AND-PRODUCT-RELEASES.md)

## Context

`QA-008` mewajibkan Retest Attempt menunjuk Test Result baru, dan retest hanya bisa dibuat dari Test Run
asal. Bug `dev_finding`, `production`, `user_ticket`, dan `qa_test` yang dicatat tanpa Test Run tidak
punya Test Run asal. Setelah diperbaiki, bug itu berhenti di `resolved`, menahan gate `unverified_bugs`,
dan tiketnya tidak bisa `resolved`.

Bug dari tiket biasanya masuk ke Feature "Perbaikan production", yang tidak punya QA Subtask, baseline,
Requirement, atau siklus uji. Aturan Test Case tindak lanjut (`QA-012`) juga mewajibkan Test Case dari
Feature yang sama, sehingga penyebab "Tidak ada Test Case" tidak pernah bisa dilengkapi di sana.

## Decision

1. Bug tanpa Test Run asal diverifikasi QA lewat **Bug Verification**: hasil lulus atau gagal, environment,
   dan minimal satu gambar atau video yang bisa dipratinjau. Test Case boleh ditunjuk, tidak wajib.
2. Bug Verification tidak bisa diubah atau dihapus. Retest Attempt menunjuk tepat satu: Test Result atau
   Bug Verification. Satu perbaikan hanya punya satu hasil.
3. Bug yang punya Test Run asal tetap memakai retest di Test Case asalnya. Jalur ini menolaknya (409).
4. Hanya QA yang mencatat. Bila Feature punya QA Subtask yang ditugaskan, hanya QA yang ditugaskan di sana;
   bila tidak ada, QA mana pun di Workspace.
5. Tindak lanjut bug production dan tiket tetap wajib lengkap sebelum `verified`. Khusus Feature
   "Perbaikan production", Test Case tindak lanjut boleh dari Feature lain di Workspace yang sama.
6. Jalur ini tidak membuat atau mengganti siklus uji.
7. Environment dicatat, tetapi verifikasi di Production belum diwajibkan karena produk belum punya
   pipeline deploy.

## Consequences

- Perlu migrasi aditif: tabel `bug_verifications`, dan `bug_retest_attempts.test_result_id` menjadi opsional.
  Owner menjalankannya di Production sebelum PR P1 di-merge.
- Gate rilis tidak dilonggarkan: setiap bug `verified` tetap harus punya Retest Attempt dengan bukti.
- Pembaca Retest Attempt tidak boleh lagi menganggap Test Result selalu ada.
- Belum berlaku di aplikasi sampai BUG-VERIFY-WITH-EVIDENCE P1 rilis.

## Alternatives

- **Wajib memilih Test Case lalu retest biasa:** ditolak. Tidak bisa dipakai di "Perbaikan production", dan
  mengganti siklus uji yang sedang berjalan.
- **Membuat Test Case dan Test Run tersembunyi:** ditolak, karena mencampur angka cakupan dan hasil uji.
- **QA mengubah status langsung tanpa bukti:** ditolak, karena melemahkan `QA-003` dan `QA-008`.
