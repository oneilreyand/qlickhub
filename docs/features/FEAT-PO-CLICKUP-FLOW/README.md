# FEAT-PO-CLICKUP-FLOW — Feature Overview

**Status:** Active
**Owner:** Owner / Product Owner; pelaksana Gemini 4 Hydrogen
**Last reviewed:** 2026-12-18
**Applicable Policy IDs:** DOC-005, DOC-006, SDLC-001, SDLC-002, UI-001, UI-002, UI-003, UI-004, UI-005, AUTH-002, DOMAIN-005, FLOW-002, FLOW-004, FLOW-007, RELEASE-001, RELEASE-002, AI-007, AI-009, AI-020

Baseline awal: `600809f6`; Phase 1 merged PR #205 (`230e7354`); Phase 2 merged PR #207 (`ca4d25d8`); Phase 3 merged PR #208 (`07dfd8b2`); Phase 4 merged PR #209 (`41920983`); Phase 5 merged PR #211 (`ac6e681f`), diikuti penyempurnaan pasca-merge PR #212 (`b317df21`), PR #214 (`3f3c5d65`), PR #218 (`f5fce5e1`), PR #219 (`91211b78`), PR #226 (`6e42c9a0`), PR #227 (`75de06f0`), PR #229 (`bd1d91d8`), PR #234 (`5c0941a0`), dan laporan UAT E4 + stabilitas PR #237 (`7d80d826`).
Owner menyetujui G0–G3 + Phase 1 (`ok jalakan phase 1`, 2026-12-16), Phase 2–5 (`ok jalankan`, 2026-12-17), serta penutupan G5/G6 pasca-UAT Production (`ok jalankan`, 2026-12-18).

## Stage Tracker

| Tahap             | Dokumen                                                                                                                                                                                                              | Status               | Gerbang         | Disetujui oleh / tanggal | Catatan                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | --------------- | ------------------------ | ------------------------------------------------------------------------------------------------ |
| 0 Problem         | [problem.md](problem.md)                                                                                                                                                                                             | Disetujui            | G0              | Owner / 2026-12-16       | Disetujui via pesan `ok jalakan phase 1`                                                         |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                                                                                                                                                           | Disetujui            | G1              | Owner / 2026-12-16       | Opsi A (Split-View bertahap 5 phase) tanpa ubah policy                                           |
| 2 PRD             | [product.md](product.md)                                                                                                                                                                                             | Disetujui            | G2              | Owner / 2026-12-16       | Flow PO bergaya ClickUp di atas palet Stitch/Light-Dark                                          |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                                                                                                                                                         | Disetujui            | G3              | Owner / 2026-12-16       | Jalur Standar — 5 Phase (Phase 1 WRA 3/16)                                                       |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/)                                                                                                                               | Disetujui            | bagian G2       | Owner / 2026-12-16       | Tanpa perubahan API/DB/RBAC                                                                      |
| 4 Build           | [phases/PHASE-01.md](phases/PHASE-01.md) · [phases/PHASE-02.md](phases/PHASE-02.md) · [phases/PHASE-03.md](phases/PHASE-03.md) · [phases/PHASE-04.md](phases/PHASE-04.md) · [phases/PHASE-05.md](phases/PHASE-05.md) | Selesai              | Approval Window | Owner / 2026-12-17       | Phase 1 (#205), Phase 2 (#207), Phase 3 (#208), Phase 4 (#209), Phase 5 (#211) + follow-up (#212, #214, #218, #219) merged ke `main` |
| 5 Test & Review   | [testing.md](testing.md)                                                                                                                                                                                             | Selesai              | G5              | Owner / 2026-12-18       | CI (`50105888067`) + UAT Production E4 [FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md](../../reports/FEAT_PO_CLICKUP_FLOW_UAT_2026-12-17.md) lulus; disetujui Owner (`ok jalankan`) |
| 6 Release & Close | [release.md](release.md)                                                                                                                                                                                             | Selesai              | G6              | Owner / 2026-12-18       | Ditutup dengan persetujuan Owner (`ok jalankan`, 2026-12-18) pasca-deploy `7d80d826`; gap uji `/work?tab=overview` akun Owner tercatat & diterima |

## 1. Tujuan dan Pengguna

Menghadirkan ergonomi kerja Product Owner bergaya ClickUp (properties bar inline, stepper ringkas, sticky contextual right rail untuk Rilis & Gate / Diskusi / Aktivitas & Bug, serta tampilan Plan/PRD/Task/Task Hub/Subtask yang menyatu) tanpa mengubah palet warna asli Qlick Hub, kontrak API, maupun batas otorisasi backend. Detail: [problem.md](problem.md) dan [solution.md](solution.md).

## 2. Requirement dan Acceptance Criteria

Requirement `REQ-PO-1` s.d. `REQ-PO-5` dan AC `AC-1.1` s.d. `AC-5.2` tercatat di [product.md](product.md).

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  OA[Owner / Admin: workspace guard] --> PO[PO: properties inline, Plan/PRD/Task, Rilis]
  PO --> DEV[Developer: cek konteks Feature & Subtask]
  DEV --> QA[QA: bukti uji & QA Sign-off]
  QA -->|passed| PO
  QA -->|failed / Bug| DEV
  PO --> REL[Release Decision di Context Rail]
```

| Pembaca       | Baca berikutnya                              | Output / handoff                    |
| ------------- | -------------------------------------------- | ----------------------------------- |
| Owner / Admin | [roles/owner-admin.md](roles/owner-admin.md) | Batas workspace dan akses           |
| PO            | [roles/po.md](roles/po.md)                   | Scope disetujui dan keputusan rilis |
| Developer     | [roles/developer.md](roles/developer.md)     | Kandidat dan bukti implementasi     |
| QA            | [roles/qa.md](roles/qa.md)                   | Test result, Bug/retest, sign-off   |

User flow per layar ada di [product.md](product.md) §3.

## 4. Data dan Relasi

Lihat [contracts.md](contracts.md). Tidak ada perubahan schema atau tabel database baru.

## 5. API dan Shared Contract

Lihat [contracts.md](contracts.md); seluruh mutasi memakai endpoint existing (`PATCH /tasks/:id`, `GET /release-decisions`, dll.).

## 6. Authorization

Lihat [authorization.md](authorization.md). Backend tetap menjadi satu-satunya penegak otorisasi (`AUTH-002`, `FLOW-002`).

## 7. UI dan Interaction States

User flow, wireframe, state UI (`UI-002`), Light/Dark (`UI-005`), dan responsivitas (`UI-003`) ada di [product.md](product.md) §3–§4 serta [3_UI_ATOMIC_DESIGN_SYSTEM.md](../../3_UI_ATOMIC_DESIGN_SYSTEM.md).

## 8. Pengujian dan Evidence

Lihat [testing.md](testing.md); pembagian phase di [breakdown.md](breakdown.md).

## 9. Release dan Readiness

Lihat [release.md](release.md). Phase 1 berstatus PR Tier 1 (`AI-020`).

## 10. Traceability

`Problem (G0) → Solution Opsi A (G1) → PRD REQ-PO-1..5 / AC-1.1..5.2 (G2) → Breakdown 5 Phase (G3) → Build Phase 1..5 → Vitest/validate/build & viewport review (G5) → PR Tier 1 & Release (G6)`
