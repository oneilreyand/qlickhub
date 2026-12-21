# AUTH-SINGLE-QUERY — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner, 2026-12-21 ("ok jalankan")
**Applicable Policy IDs:** SDLC-001, PERF-001, DATA-006, AUTH-001

## Masalah

Pada setiap request terautentikasi, `authenticate.ts` menjalankan dua query terpisah (`sessionManager.isSessionActive` dan `UserModel.findByPk`) yang pada pool produksi serverless `max: 1` (`sequelizePool.ts`) terserialisasi menjadi dua round-trip DB berurutan. Khusus `GET /v1/auth/session`, route handler menjalankan `UserModel.findByPk` sekali lagi (total 3 query DB).

## Bukti

- `apps/api/src/http/middleware/authenticate.ts:27-30` (`Promise.all` dua query pada pool `max: 1`).
- `apps/api/src/modules/auth/auth.routes.ts:417-425` (`UserModel.findByPk` ulang).
- Asosiasi `AuthSessionModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' })` sudah ada di `apps/api/src/db/models/associations/authAssociations.ts:19`.
- Tercatat di `PROD-LATENCY-FOLLOWUP` butir (5) pada `TODO.md`.
