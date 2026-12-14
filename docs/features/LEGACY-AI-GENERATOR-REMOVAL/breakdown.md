# LEGACY-AI-GENERATOR-REMOVAL — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-14 ("kerjakan sisanya"); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, AI-001, CONTRACT-001, AI-020

Jalur: **Standar** (WRA 5/16 — dua lapisan API + kontrak (1), shared contract berubah (1), path
Tier 2 `apps/api/src/app.ts` (1), penghapusan endpoint dengan pemanggil luar `unverified` (1), test
integrasi baru (1); tanpa data/migrasi/otorisasi baru (0)).

## 1. Peta phase

| Phase | Tujuan                                               | AC                     | WRA  | Bergantung pada                                 | Status          |
| ----- | ---------------------------------------------------- | ---------------------- | ---- | ----------------------------------------------- | --------------- |
| P1    | Endpoint generator lama hilang; writer bersama tetap | AC-1.1, AC-2.1, AC-3.1 | 5/16 | SINGLE-FEATURE-ENTRY (UI sudah tidak memanggil) | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Hapus endpoint generator lama

| Task ID | Layer   | Pekerjaan                                                                               | File/path                                                                                | AC             | Bukti selesai                 |
| ------- | ------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------- | ----------------------------- |
| P1-BE-1 | BE      | Hapus route, controller, service, klien Gemini lama, dan test-nya; lepas route dari app | `apps/api/src/modules/ai/*` (kecuali `aiTaskDraftPersistence.ts`), `apps/api/src/app.ts` | AC-1.1         | Integration test 404 (E3)     |
| P1-BE-2 | Kontrak | Sisakan skema yang dipakai writer bersama                                               | `packages/contracts/src/aiTaskGenerator.ts`, `contracts.test.ts`                         | AC-3.1         | Test kontrak + typecheck (E2) |
| P1-FE-1 | FE      | N/A — UI sudah dihapus di SINGLE-FEATURE-ENTRY                                          | —                                                                                        | —              | —                             |
| P1-QA-1 | QA      | Suite API penuh di PostgreSQL bersih                                                    | `apps/api/dist/**/__tests__`                                                             | AC-1.1, AC-2.1 | Hasil `node --test` (E3)      |

## 3. Stop condition

Berhenti bila writer bersama atau Feature Spec ikut harus diubah, atau bila ditemukan pemanggil
endpoint di repo.
