# AUTH-SINGLE-QUERY — Tahap 5: Test & Review

**Status:** Kandidat teruji (menunggu CI & label `owner-approved` Tier 2)
**Gerbang:** G5 — verifier independen atau CI + label `owner-approved` (Tier 2)
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, PERF-001

## AC → Bukti

| AC                                                       | Level | Bukti yang Dijalankan                                                                                                                                        |
| -------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-1 Tepat 1 `SELECT` dengan `LEFT OUTER JOIN "users"`   | E3    | `authenticateQueryCount.test.js` (`captureSql` dengan strip prefix `Executing (default): `) — 1 `SELECT` dengan `LEFT OUTER JOIN "users"` (pass)             |
| AC-2 Tanpa kolom rahasia di SQL maupun JSON              | E3    | `authenticateQueryCount.test.js` — SQL tanpa `password_hash`/`password_reset_token`; JSON tanpa `passwordHash`/`passwordResetToken`/`passwordResetExpiresAt` |
| AC-3 `SESSION_OVERRIDDEN` & `UNAUTHORIZED` tetap terjaga | E3    | `authenticateQueryCount.test.js` + suite auth PostgreSQL (`credentialSecurityApiIntegration`, `onboardingApi`, `passwordResetApiIntegration`, `jwt`)         |
| AC-4 Kompatibilitas `isSessionActive`                    | E3    | `sessionManager.test.js` (6/6 pass)                                                                                                                          |

## Ringkasan Verifikasi Lokal (2026-12-21)

- **Lingkungan database:** PostgreSQL 16 lokal disposable (`127.0.0.1:5432`, user `postgres`, `DATABASE_SSL=false`), dimigrasi via `npm --prefix apps/api run db:migrate:test`, lalu dihapus otomatis pada `EXIT`.
- **Run penuh suite auth (sebelum perbaikan regex prefix di `authenticateQueryCount.test.ts`):**
  - Perintah: `npm --prefix packages/contracts run build && npm --prefix apps/api run build && ... node --test apps/api/dist/modules/auth/__tests__/*.test.js` (DB `qlickhub_perf_p4_test_20261221`)
  - Hasil: `33 tests, 7 suites, 32 pass, 1 fail, 0 skip` (`17,903.79 ms`).
  - Satu kegagalan hanya karena filter tes belum melepas prefix `Executing (default): ` dari Sequelize (`0 !== 1`). Suite lain lulus: `credentialSecurityApiIntegration` (15/15), `jwt` (3/3), `onboardingApi` (5/5), `passwordResetApiIntegration` (1/1), `passwordResetToken` (1/1), `sessionManager` (6/6), dan tes ke-2 `authenticateQueryCount` (1/1).
- **Run ulang setelah perbaikan regex prefix tes:**
  - Perintah: `npm --prefix apps/api run build && ... node --test apps/api/dist/modules/auth/__tests__/authenticateQueryCount.test.js apps/api/dist/modules/auth/__tests__/sessionManager.test.js && npm run lint && npm run typecheck:api` (DB `qlickhub_perf_p4_retest_20261221`)
  - Hasil tes: `8 tests, 2 suites, 8 pass, 0 fail, 0 skip` (`13,337.71 ms`).
  - `npm run lint`: `0 errors, 15 warnings` (seluruh warning pre-existing di `apps/web/src`, 0 di file yang berubah).
  - `npm run typecheck:api`: exit 0.
- **Dokumentasi:**
  - `npm run docs:check`: `12/12 pass`, `Documentation governance passed.`
  - `npm run docs:completeness`: `66 gap (DS-R01=57, DS-R03=9); 66 sudah di baseline, 0 baru, 4 sudah beres.`

## Gap & Catatan

- Full suite `apps/api/dist/modules/auth/__tests__/*.test.js` tidak diulang seluruhnya setelah perbaikan regex lokal pada file tes (tidak ada perubahan kode produksi di antara dua run); CI `verify` akan menjalankan suite penuh.
- Pengecekan eksplisit string SQL di `authenticateQueryCount.test.ts` memeriksa ketiadaan `password_hash` dan `password_reset_token`; `password_reset_expires_at` dikecualikan melalui allowlist `attributes` di `isSessionActiveWithUser` dan dicek absen (`passwordResetExpiresAt`) di JSON respons.
- Pengukuran produksi (`/v1/auth/session` terautentikasi di `https://qlickhub.vercel.app`) belum dilakukan sebelum merge Tier 2 dan deploy.
