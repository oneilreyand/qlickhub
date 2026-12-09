# BUG-SOURCES — Tahap 4: Build Phase 02 — Antrean triase

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-3.1, AC-3.2, AC-3.3, AC-3.4
**Applicable Policy IDs:** AI-009, AI-013, AI-014, QA-011, RELEASE-001

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P2-BE-1, P2-FE-1 (P2-QA-1 = UAT QA)                                                                                                                                                                                                                                     |
| Branch / baseline commit         | `feat/bug-sources-p2-p3` @ `8548d450` (`main` setelah PR #163)                                                                                                                                                                                                          |
| File/path yang diizinkan         | `modules/bugs/`, `policies/bugPolicy.ts`, `releaseDecisions/` (gate), `leader/` (metrik tanpa bug `rejected`), `packages/contracts/src/bug.ts`, `apps/web` (panel triase di halaman Bug), dokumen BUG-SOURCES, `POLICY_REGISTRY.md` (`RELEASE-001`), ADR-048, `TODO.md` |
| Urutan aksi yang diizinkan       | edit → test → commit → PR (Owner push) → merge (Tier 2, label `owner-approved`)                                                                                                                                                                                         |
| Pemeriksaan yang akan dijalankan | integration API PostgreSQL, suite API/web penuh, contracts, typecheck, lint, `docs:check`, E2E desktop + ponsel                                                                                                                                                         |
| Risiko & recovery                | Tanpa migrasi. Gate berubah hanya untuk status `rejected` (baru ada lewat triase); revert PR mengembalikan perilaku                                                                                                                                                     |
| Masa berlaku                     | sampai PR BI-P2/P3 dibuat                                                                                                                                                                                                                                               |
| Disetujui                        | Owner (reyand), 2026-12-08 18:11 — "bisa kamu jalankan semua sekaligus" (BI-P2 dan BI-P3 sekaligus, setelah BI-P1 rilis)                                                                                                                                                |

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                           | Ringkasan                                                                                                                                                                                                                                                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2-BE-1 | `contracts/src/bug.ts` (`TriageBugSchema`, aksi `bug_triaged`), `bugService.ts` (`triageBug`, `assertRequirementOnFeature`), `bugController.ts`, `bugRoutes.ts`, `bugPolicy.ts` (`assertCanTriageBug`) | `POST /v1/workspaces/:workspaceId/bugs/:bugId/triage`: terima (severity akhir, Developer, Requirement wajib untuk `dev_finding`/`qa_test`) → `open`; duplikat (bug asal di Feature yang sama, sudah diterima) atau bukan bug (alasan wajib) → `rejected`. Aktivitas `bug_triaged`, notifikasi ke assignee/pelapor. Hanya bug `needs_triage` (409 selain itu). |
| P2-BE-1 | `qaEvidenceCompletionGate.ts`, `releaseDecisionService.ts`, `leaderPipeline.ts`, `leaderService.ts`, `qualityBoard.ts`, `teamReport.ts`                                                                | Bug `rejected` tidak dihitung di gate `unverified_bugs`, gate QA evidence, dan metrik Leader Hub.                                                                                                                                                                                                                                                             |
| P2-FE-1 | `organisms/BugTriagePanel.tsx`, `pages/BugWorkPage.tsx`, `lib/api/bugService.ts`                                                                                                                       | Panel triase (Terima / Duplikat / Bukan bug) di halaman Bug untuk QA/Owner/Admin bila status `needs_triage`. Tab "Perlu triase" ada di Bug Hub (BI-P3).                                                                                                                                                                                                       |

## 3. Pemeriksaan yang dijalankan

Dicatat di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                                                  | Alasan                                                                           | Masih dalam scope? | Persetujuan baru? |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------ | ----------------- |
| Tab "Perlu triase" dibangun di halaman Bug Hub `/bugs` (BI-P3), bukan halaman terpisah.  | PRD §3 langkah 3 memakai `/bugs?tab=triage`; BI-P2 dan BI-P3 dikerjakan bersama. | Ya                 | Tidak             |
| Duplikat hanya boleh menunjuk bug yang sudah diterima (bukan `needs_triage`/`rejected`). | Mencegah rantai duplikat ke bug yang belum valid.                                | Ya                 | Tidak             |

## 5. Hasil

- PR gabungan BI-P2 + BI-P3, Tier 2 (`apps/api/src/policies/**`, `docs/adr/**`, `docs/POLICY_REGISTRY.md`). Tanpa migrasi.
