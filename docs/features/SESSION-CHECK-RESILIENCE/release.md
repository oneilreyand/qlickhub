# SESSION-CHECK-RESILIENCE — Tahap 6: Release & Close

**Status:** Draft
**Applicable Policy IDs:** AI-020, SDLC-001

- Tier: **Tier 2** (`apps/api/src/http/middleware/authenticate.ts`, `apps/api/src/modules/auth/**`) — menunggu label `owner-approved` dan merge oleh Owner.
- Merge ke `main` memicu deploy Production. Tidak ada migrasi, dan sesi yang sedang berjalan tetap sah.
- Verifikasi setelah rilis: matikan jaringan, buka satu halaman, pastikan "Sesi belum bisa diperiksa" tampil; nyalakan lagi dan tekan "Coba Lagi".
- Rollback: revert commit.
- Belum dirilis.
