# LEGACY-AI-GENERATOR-REMOVAL — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-14 ("kerjakan sisanya")
**Applicable Policy IDs:** SDLC-001, AI-001, CONTRACT-001

## Opsi

| Opsi             | Isi                                                                                                                                                                                                | Pro                                            | Kontra                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------- |
| A (rekomendasi)  | Hapus route, controller, service, klien Gemini lama, dan skema request/response; pertahankan writer bersama `aiTaskDraftPersistence` + `ApplyTaskDraftInputSchema` yang dipakai Feature Spec Apply | Satu jalur AI (tahap Plan); kode lebih sedikit | Mengubah shared contract dan `app.ts` (Tier 2)     |
| B                | Biarkan endpoint, matikan lewat feature flag                                                                                                                                                       | Mudah dibalik                                  | Kode mati tetap dipelihara; flag bisa terbuka lagi |
| Tidak dikerjakan | Biarkan endpoint                                                                                                                                                                                   | Tanpa kerja                                    | Jalur pintas tetap ada                             |

## Decision Snapshot

Opsi A. Policy tidak berubah (AI-001 tetap: AI hanya memberi draft, diterapkan manusia), jadi tidak
perlu ADR. `GEMINI_API_KEY`/`GEMINI_MODEL` tetap karena dipakai AI tahap Plan.
