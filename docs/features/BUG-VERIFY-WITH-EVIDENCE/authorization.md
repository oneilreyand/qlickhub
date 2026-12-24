# BUG-VERIFY-WITH-EVIDENCE — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-009, AUTH-013, QA-003

| Action                             | Owner / Admin | PO    | Developer              | QA                | Backend enforcement and evidence                                |
| ---------------------------------- | ------------- | ----- | ---------------------- | ----------------- | --------------------------------------------------------------- |
| Membaca hasil dan bukti verifikasi | Ya            | Ya    | Bug yang boleh ia baca | Ya                | `assertBugReadable`; integration test P1                        |
| Mencatat verifikasi                | Tidak         | Tidak | Tidak                  | Ya, dengan syarat | Service bug di dalam transaksi; integration test 201/403/409 P1 |
| Mengubah atau menghapus verifikasi | Tidak         | Tidak | Tidak                  | Tidak             | Trigger database; tidak ada endpoint                            |

**Syarat QA:**

1. Bila Feature punya QA Subtask yang ditugaskan dan tidak dibatalkan, hanya QA yang ditugaskan di sana.
2. Bila tidak ada, QA mana pun di Workspace. Ini diperlukan untuk "Perbaikan production", yang tidak punya
   QA Subtask, dan sejalan dengan triase (`QA-011`).

Support tidak punya akses ke bug (`AUTH-017`). Tombol di web bukan otorisasi; server memeriksa ulang.
