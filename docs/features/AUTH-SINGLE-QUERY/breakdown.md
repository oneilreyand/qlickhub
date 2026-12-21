# AUTH-SINGLE-QUERY — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner, 2026-12-21 ("ok jalankan")
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, PERF-001, AUTH-001, TEST-001

## WRA — Phase 01 (5/16, Jalur Standar)

- Lapisan terdampak: 0 (satu layer API)
- Authorization: 1 (optimasi internal path `authenticate`, tanpa boundary baru)
- Ketersinggungan: 2 (semua route terautentikasi memakai `authenticate`)
- Validasi: 2 (test integrasi PostgreSQL dengan `captureSql` + regresi auth)

## Phase 01 — Join Session & User + Reuse `req.authUser`

- **BE:** Tambah `sessionManager.isSessionActiveWithUser`, perbarui `authenticate.ts` (pasang `req.authUser`), dan gunakan `req.authUser` di `GET /v1/auth/session`.
- **FE:** N/A (kontrak publik tidak berubah).
- **QA:** Tambah `apps/api/src/modules/auth/__tests__/authenticateQueryCount.test.ts` dan jalankan seluruh suite tes auth di PostgreSQL disposable.
