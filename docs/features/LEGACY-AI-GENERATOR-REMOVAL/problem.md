# LEGACY-AI-GENERATOR-REMOVAL — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-14 ("kerjakan sisanya")
**Applicable Policy IDs:** SDLC-001, AI-001, CONTRACT-001

## 1. Masalah

Empat endpoint AI Task Generator lama masih aktif di API walau UI-nya sudah dihapus
([SINGLE-FEATURE-ENTRY](../../plans/quick/SINGLE-FEATURE-ENTRY.md)). Endpoint itu bisa membuat
Feature lengkap tanpa tahap Plan, sehingga melewati alur Plan → PRD → Task → Apply yang wajib.

## 2. Bukti masalah

| Bukti                                                                                                                             | Sumber                                                                               | Level |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----- |
| Route `POST /v1/workspaces/:workspaceId/ai/{generate-task-draft,chat-refinement,synthesize-from-chat,apply-task-draft}` terdaftar | `apps/api/src/modules/ai/aiTaskGeneratorRoutes.ts`, `apps/api/src/app.ts` @ 6ec2db01 | E1    |
| Tidak ada pemanggil di web setelah SINGLE-FEATURE-ENTRY                                                                           | `grep aiTaskGeneratorService apps/web/src` → 0 hasil                                 | E1    |
| `apply-task-draft` membuat Feature + Requirement + Subtask tanpa Feature Spec/Plan                                                | `aiTaskGeneratorService.applyDraft`                                                  | E1    |

## 3. Siapa yang terdampak

| Role               | Situasi                                                 | Seberapa sering               | Dampak                   |
| ------------------ | ------------------------------------------------------- | ----------------------------- | ------------------------ |
| Owner / Admin / PO | Bisa membuat Feature lewat API tanpa Plan (agent/skrip) | Jarang, tapi tanpa jejak Plan | Alur wajib bisa dilewati |
| Developer          | Memelihara dua klien Gemini dan dua kontrak draft       | Setiap perubahan AI           | Beban pemeliharaan       |

## 4. Bila tidak dikerjakan

Jalur pintas tetap terbuka untuk agent/MCP di masa depan, dan kode AI ganda tetap dipelihara.

## 5. Metrik sukses

Keempat endpoint menjawab 404 dan tidak menulis data; Feature Spec Apply (pemakai writer bersama)
tetap lulus.

## 6. Unknown

| Hal                                         | Cara membuktikan                                                                                            |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Pemanggil di luar repo (skrip, sistem lain) | Tidak ada di repo dan dokumen MCP; `unverified` untuk trafik Production — dicek di log Vercel setelah rilis |
