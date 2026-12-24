# BUG-VERIFY-WITH-EVIDENCE — Data, API, and Shared Contracts

**Applicable Policy IDs:** DOC-005, QA-007, QA-008, DATA-001, DATA-007, CONTRACT-001

## Data and relations

- **Tabel baru `bug_verifications`** (per Workspace, RLS aktif): satu baris per hasil verifikasi, menunjuk
  bug dan Resolution Event. Menyimpan hasil, hasil aktual, catatan, environment, build, Test Case opsional,
  pencatat, waktu, serta snapshot bukti dan jumlah gambar/video yang siap dipratinjau.
  Trigger menolak `UPDATE` dan `DELETE`, dengan pola yang sama seperti bukti tersegel Test Result.
- **`bug_retest_attempts`**: `test_result_id` menjadi opsional, ditambah `verification_id`. CHECK memastikan
  tepat satu yang terisi. `uk_bra_resolution` tetap menjaga satu hasil per perbaikan.
- **Migrasi:** aditif, tanpa mengubah baris yang ada. Mundur ditolak bila sudah ada baris `bug_verifications`,
  supaya bukti tidak hilang.
- **Audit:** `bug_activities` memakai aksi `bug_verified` dan `bug_reopened` yang sudah ada, dengan
  `verificationId` di metadata.

## API and executable contract

- Baru: `POST /v1/workspaces/:workspaceId/bugs/:bugId/verifications`. Catatan, Retest Attempt, status bug,
  audit, dan outbox disimpan dalam satu transaksi.
- Berubah: riwayat retest (`GET …/retest-history`) membawa `verification` untuk attempt tanpa Test Result;
  `GET …/bugs?queue=retest` memuat bug tanpa hasil uji asal.
- Sumber: `packages/contracts/src/bug.ts`. Bentuk field ditulis di sana saat P1, tidak disalin ke sini.

## Boundary notes

- Pembaca `bug_retest_attempts` yang harus ikut diperiksa: gate penyelesaian QA (`qaEvidenceCompletionGate.ts`),
  riwayat retest (`bugRetest.ts`), Beban kerja (`personQueues.ts`), kualitas (`qualityBoard.ts`), dan
  Leader Hub (`leaderService.ts`).
- Tidak berubah: Test Case, Test Run, siklus uji, dan retest bug yang berasal dari hasil uji.
- Aturan Test Case tindak lanjut (`assertFollowUpTestCaseOnFeature`) hanya dilonggarkan untuk Feature
  dengan `system_kind = 'production_fixes'`.
