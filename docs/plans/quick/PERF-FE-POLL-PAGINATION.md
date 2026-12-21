# QUICK — PERF-FE-POLL-PAGINATION Polling notifikasi visibility-aware & pagination paralel Beranda

**Status:** Disetujui
**WRA:** 4/16 — ketersinggungan 1 (dua hook frontend: `useNotifications`, `useWorkspaceRootFeatures`), validasi 2 (unit test timer `visibilitychange` + gelombang paralel berbatas + build web), requirement 1 (interval fallback `60s` disetujui Owner). Satu layer (web), tanpa perubahan shared contract, data/migrasi, authorization, atau release gate.

## Problem

- Gejala: Tab browser di background tetap mengirim request `GET /v1/notifications` setiap 15 detik (`PROD-LATENCY-FOLLOWUP` butir 3), dan Beranda (`useWorkspaceRootFeatures`) memuat halaman `2..N` secara berurutan satu per satu.
- Bukti: `apps/web/src/features/notifications/hooks/useNotifications.ts:20-24` (`setInterval(..., 15000)` tanpa cek `visibilityState`) dan `apps/web/src/lib/hooks/useWorkspaceRootFeatures.ts:44-54` (`for (let page = 1; ...)` sekuensial).
- Penyebab: Polling fallback tidak menghormati visibilitas tab dan pagination tidak memanfaatkan paralelisme berbatas setelah halaman 1 mengembalikan `total`.

## Perubahan

- File/path: `apps/web/src/features/notifications/hooks/useNotifications.ts`, `apps/web/src/features/notifications/hooks/__tests__/useNotifications.test.tsx`, `apps/web/src/lib/hooks/useWorkspaceRootFeatures.ts`, `apps/web/src/lib/hooks/__tests__/useWorkspaceRootFeatures.test.ts`, `docs/plans/quick/PERF-FE-POLL-PAGINATION.md`.
- Bukan scope: SSE in-memory (`realtimeEventBus.ts` / `/realtime-stream` / `/leader/stream`), `sequelizePool.ts`, perubahan API/kontrak, dan pemecahan chunk `TaskDetailDrawer` (`350 KB` / `83.9 KB` gzip).

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                                         | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------- |
| AC-1: Polling notifikasi berjalan tiap `60s` saat tab aktif, berhenti (0 request) saat tab `hidden`, dan langsung refresh saat kembali `visible`                                                                           | E2                              | Vitest `useNotifications.test.tsx`                                                       |
| AC-2: `useWorkspaceRootFeatures` memuat hanya halaman 1 bila `total <= 100`, memuat halaman `2..N` secara paralel berbatas (maks 4 bersamaan) sesuai urutan halaman, dan mengabaikan respons stale saat Workspace berganti | E2                              | Vitest `useWorkspaceRootFeatures.test.ts`                                                |
| AC-3: Build web, typecheck, lint, docs check, dan SDLC check lulus                                                                                                                                                         | E2                              | `npm run build:web && npm run validate && node scripts/checkSdlc.mjs --base origin/main` |

## Approval Window

- Task / baseline: `PERF-FE-POLL-PAGINATION` (bagian dari `PROD-LATENCY-FOLLOWUP`) @ `189fd9ba`
- Path yang diizinkan: daftar pada bagian Perubahan
- Urutan aksi: edit → test → build → validate → commit → push branch → PR Tier 1 dengan auto-merge (`AI-020`)
- Masa berlaku dan stop condition: sampai PR dibuka; tidak ada push ke `main`, tidak menyentuh SSE maupun API.

**Disetujui:** Owner, 2026-12-21, "ok jalankan" di chat untuk P4 + P5 (polling 60s).

## Hasil

- `npm --prefix apps/web run test -- src/features/notifications/hooks/__tests__/useNotifications.test.tsx src/lib/hooks/__tests__/useWorkspaceRootFeatures.test.ts` — exit 0 — **4/4 pass, 0 fail, 0 skip**.
- `npm --prefix packages/contracts run build && npm run build:web` — exit 0 — 1.900 modul selesai di-build.
- `npm run docs:check && npm run docs:completeness && npm run lint && npm run typecheck:web` — exit 0 — docs 12/12, 0 gap baru, `lint` 0 error (15 warning lama), `typecheck:web` lulus.
- PR dan tier: Tier 1 (frontend hooks + tests + Quick Card).
- Gap: Pengamatan runtime E4 tab `hidden` / Beranda >100 Feature di Production belum dilakukan dari sesi ini.
