# AUTH-SINGLE-QUERY — Tahap 6: Release & Close

**Status:** Draft (merged & deployed di produksi, E4 terautentikasi lulus dengan catatan gap timing, menunggu penutupan G6)
**Gerbang:** G6 — PR Tier 2 (`authenticate.ts`, `apps/api/src/modules/auth/**`) disetujui Owner lewat label `owner-approved` (`AI-020`).
**Applicable Policy IDs:** AI-013, AI-020, DOC-003, PERF-001

## Rencana & Status Rilis

- **PR:** PR #265 (`32adb06e`, Tier 2, merged `2026-12-21T07:40:43Z`) setelah `owner-approved` terpasang (`owner-gate` run kedua **SUCCESS** `07:40:39Z`); `verify`, `e2e`, dan `Vercel` preview **SUCCESS**.
- **Deploy produksi:** Vercel status `success` (`2026-12-21T07:42:45Z`).
- Tanpa migrasi database atau perubahan environment variable.
- **Verifikasi pasca-deploy (E4 read-only, `2026-12-21`):** `GET /v1/auth/session` mengembalikan HTTP `200` (`content-length: 278`, `x-vercel-id: sin1::hnd1`) pada reload `/leader-hub` (reload penuh `922 ms`) dan reload `/work?tab=tasks` (selesai `534 ms` dari awal reload, `<=334 ms` dari penerimaan Vercel). `0` console error / `4xx` / `5xx`.
- **Gap & sisa:** durasi ResourceTiming terisolasi untuk `/v1/auth/session` tidak tersedia lewat otomasi browser; menunggu penutupan G6 oleh Owner.
