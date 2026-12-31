# WORK-MUTATION-ROLES — Tahap 6: Release & Close

**Status:** Draft
**Applicable Policy IDs:** SDLC-001, AI-020

- Tier: **Tier 2** (authorization dan policy): PR menunggu label `owner-approved`.
- Tanpa migrasi. Merge ke `main` memicu deploy Production.
- Sebelum merge, PO memastikan setiap Feature yang sedang ditinjau punya Subtask QA yang diberikan ke anggota QA.
- Verifikasi setelah rilis: QA tanpa Subtask di sebuah Feature tidak bisa menyetujui kerjaannya, QA Feature itu
  bisa; mengubah peran anggota yang memegang kerjaan ditolak dengan jumlahnya.
- Rollback: revert commit; tidak ada data yang berubah.
- Belum dirilis.
