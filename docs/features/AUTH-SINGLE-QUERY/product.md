# AUTH-SINGLE-QUERY — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner, 2026-12-21 ("ok jalankan")
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, SDLC-001, PERF-001, AUTH-001, AUTH-005

## Requirement & Acceptance Criteria

- **AC-1 (Single Query):** `GET /v1/auth/session` (termasuk middleware `authenticate`) mengeksekusi tepat **1** query `SELECT` SQL dengan `LEFT OUTER JOIN "users"`.
- **AC-2 (No Secret Leakage):** Query dan response JSON tidak pernah menyertakan `password_hash`, `password_reset_token`, atau `password_reset_expires_at`.
- **AC-3 (Auth Invariants):** Sesi dicabut mengembalikan `401 SESSION_OVERRIDDEN`; sesi kedaluwarsa, user terhapus (soft-delete paranoid), dan perubahan role (`payload.role !== user.role`) mengembalikan `401 UNAUTHORIZED`. Sejak [SESSION-CHECK-RESILIENCE](../SESSION-CHECK-RESILIENCE/contracts.md), sesi kedaluwarsa mengembalikan `401 SESSION_EXPIRED`.
- **AC-4 (Compatibility):** `sessionManager.isSessionActive` tetap dipertahankan agar caller dan test lama tidak berubah.
