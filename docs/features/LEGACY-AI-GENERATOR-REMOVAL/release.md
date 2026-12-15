# LEGACY-AI-GENERATOR-REMOVAL — Tahap 6: Release & Close

**Status:** Draft
**Applicable Policy IDs:** AI-020, SDLC-001

- Tier: **Tier 2** (`apps/api/src/app.ts`, `quality/doc-baseline.json` bila berubah) — PR menunggu label `owner-approved`.
- Merge ke `main` memicu deploy Production (Vercel). Tidak ada migrasi.
- Verifikasi setelah rilis: `POST /v1/workspaces/:id/ai/generate-task-draft` di Production → 404; buat Feature lewat "Buat Feature" tetap berjalan; cek log Vercel untuk pemanggil lama.
- Belum dirilis.
