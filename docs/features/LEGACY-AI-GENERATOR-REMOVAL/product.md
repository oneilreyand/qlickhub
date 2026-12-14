# LEGACY-AI-GENERATOR-REMOVAL — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-14 ("kerjakan sisanya")
**Applicable Policy IDs:** SDLC-001, AI-001, CONTRACT-001, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                                    | AC                                                                                                                                                                                             | Bukti minimum                  |
| ----- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| REQ-1 | Endpoint AI Task Generator lama tidak tersedia | AC-1.1: `POST /v1/workspaces/:id/ai/{generate-task-draft,chat-refinement,synthesize-from-chat,apply-task-draft}` oleh Owner yang login menjawab 404 dan jumlah Task di workspace tidak berubah | E3 integration test PostgreSQL |
| REQ-2 | Feature Spec Apply tetap bekerja               | AC-2.1: suite Feature Spec dan task effort (pemakai `aiTaskDraftPersistence`) lulus                                                                                                            | E3 integration test PostgreSQL |
| REQ-3 | Kontrak hanya memuat skema yang dipakai        | AC-3.1: `@qlick/contracts` tidak lagi mengekspor skema request/response generator; typecheck kontrak, API, web lulus; test kontrak lulus                                                       | E2                             |

## 2. Peran

Tidak ada perubahan alur per peran: Owner/Admin/PO membuat Feature lewat "Buat Feature" (Plan).
Detail: [roles/](roles/).

## 3. User flow

Tidak ada layar baru. UI generator sudah dihapus di SINGLE-FEATURE-ENTRY.

## 4. Wireframe

N/A — tidak ada UI.
