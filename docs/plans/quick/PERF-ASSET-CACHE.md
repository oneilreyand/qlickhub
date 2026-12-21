# QUICK — PERF-ASSET-CACHE Cache immutable untuk aset Vite ber-hash di Edge

**Status:** Disetujui
**WRA:** 2/16 — validasi 1 (perlu cek header `Cache-Control` via `curl` pasca-deploy), ketersinggungan 1 (berlaku untuk semua aset di `/assets/*`). Satu layer konfigurasi deployment (`vercel.json`), tanpa perubahan shared contract, data/migrasi, authorization, atau release gate.

## Problem

- Gejala: Setiap reload halaman di Production tetap memvalidasi ulang seluruh JS/CSS Vite ber-hash ke edge.
- Bukti: Header produksi 2026-12-21 pada `https://qlickhub.vercel.app/assets/index-DKEy3F8s.js` (161 KB gzip, `x-vercel-cache: HIT`) dan `index-DU2sBfHB.css` (21 KB gzip, `x-vercel-cache: MISS`) sama-sama mengembalikan `cache-control: public, max-age=0, must-revalidate`. Seluruh file di `apps/web/dist/assets/` memakai hash konten Vite; `apps/web/public/` tidak menaruh file apa pun di bawah `/assets/`.
- Penyebab: `vercel.json` belum menetapkan aturan `headers` untuk `/assets/(.*)` (dan `.vercel/project.json` memakai `"framework": null`, sehingga Vercel tidak menerapkan header cache default Vite).

## Perubahan

- File/path: `vercel.json`, `docs/plans/quick/PERF-ASSET-CACHE.md`.
- Bukan scope: caching `index.html`, `/favicon.svg`, `/manifest.webmanifest`, `/firebase-messaging-sw.js`, atau route API `/v1/*`; perubahan kode aplikasi, dependency, migrasi, atau `TODO.md` (menghindari konflik dengan working tree lokal; dicatat di PR lanjutan).

## Acceptance Criteria → bukti

| AC                                                                                                                                                                                                   | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------ |
| AC-1: `vercel.json` valid dan menetapkan `Cache-Control: public, max-age=31536000, immutable` hanya untuk `/assets/(.*)`                                                                             | E2                              | Parse JSON + `npm run validate` + `npm run sdlc:check -- --base origin/main`   |
| AC-2: Setelah merge/deploy Preview atau Production, `/assets/*.js` dan `/assets/*.css` mengirim `max-age=31536000, immutable`, sementara `/` dan `/login` tetap `public, max-age=0, must-revalidate` | E4                              | `curl -sI` pasca-deploy (tercatat sebagai gap sampai PR Tier 2 di-merge Owner) |

## Approval Window

- Task / baseline: `PERF-ASSET-CACHE` (bagian dari `PROD-LATENCY-FOLLOWUP`) @ `ba5a39c2`
- Path yang diizinkan: `vercel.json`, `docs/plans/quick/PERF-ASSET-CACHE.md`
- Urutan aksi: edit → validasi → commit → push branch → PR Tier 2 (menunggu label `owner-approved` dari Owner sesuai `AI-020`)
- Masa berlaku dan stop condition: sampai PR dibuka; tidak ada push ke `main`, tidak menambahkan label `owner-approved`, tidak memodifikasi `index.html`/API.

**Disetujui:** Owner, 2026-12-21, "ok jalankan" di chat untuk rekomendasi Batch 1 (P1 + P2).

## Hasil

- Validasi lokal (`wt-perf-asset-cache`, baseline `ba5a39c2`):
  - `node -e 'JSON.parse(...)'` atas `vercel.json` — exit 0 — JSON valid.
  - `npm run docs:check` — exit 0 — 12/12 pass, governance passed.
  - `npm run docs:completeness` — exit 0 — 0 gap baru (68 gap baseline lama).
  - `npm run env:examples:check && npm run tier:test && npm run sdlc:test && npm run theme:check` — exit 0 — 5/5 tier, 10/10 sdlc, env & theme pass.
  - `npm run validate` (`docs:check`, `docsys:test`, `docs:completeness`, `env:examples`, `sdlc:test`, `migrations:prod:test`, `agent:policy:test`, `tier:test`, `theme:check`, `lint` 0 error / 15 warning lama) — `typecheck` awalnya gagal karena `packages/contracts/dist` belum di-build di worktree baru; setelah `npm --prefix packages/contracts run build && npm run typecheck` — exit 0 (contracts, api, web).
  - `node scripts/checkSdlc.mjs --base origin/main` — exit 0 — pass.
- PR dan tier: Tier 2 (`vercel.json`) — menunggu label `owner-approved` dari Owner (`AI-020`).
- Gap: Verifikasi E4 (`curl -sI` pada URL Preview/Production) dilakukan setelah PR Tier 2 disetujui Owner dan ter-deploy.
