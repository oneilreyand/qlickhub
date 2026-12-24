# SINGLE-TEST-CASE-SOURCE — Tahap 6: Release & Close

**Status:** Draft
**Applicable Policy IDs:** AI-020, SDLC-001

- Tier: **Tier 2** (`apps/api/src/db/migrations/**`, `apps/api/src/modules/mcp/**`) — menunggu label `owner-approved` dan merge oleh Owner.
- **Sebelum merge:** Owner menjalankan migrasi 112 di Production (ADR-039). Kode lama tetap berjalan dengan data hasil pindahan karena draf tidak dihitung.
- Sampai deploy selesai, jangan memakai tool lama; baris yang masuk setelah migrasi tidak ikut dipindahkan.
- Verifikasi setelah rilis: 16 draf untuk REQ-042, REQ-043, REQ-044 terlihat QA beserta Given/When/Then; `get_workspace_traceability` menghitung Test Case QA; klien MCP disambungkan ulang.
- Rollback: revert commit; data tidak perlu diubah.
- **Phase 1:** merge 2026-12-23 17:00 WIB (#283, `0acb9faa`); migrasi 112 terpasang (96 migrasi). Dibaca di Production: 16 draf (TC-0003 sampai TC-0018) tampil di Subtask QA, dan traceability menghitung Test Case QA saja.
- **Phase 2:** di Production sejak 2026-12-23 21:52 WIB (#285, #286); tanpa migrasi. Diuji ulang dengan akun QA 22:18 WIB: satu draf dilengkapi (AC, skenario, langkah, hasil), disimpan, lalu diaktifkan.
- **Phase 3:** belum dirilis; tanpa migrasi. Setelah rilis: PO tidak bisa mengimpor, impor QA menghasilkan draf, dan klien MCP disambungkan ulang karena keterangan `create_test_case` berubah.
