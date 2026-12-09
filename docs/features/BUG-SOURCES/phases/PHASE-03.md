# BUG-SOURCES — Tahap 4: Build Phase 03 — Bug Hub lintas sumber

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-4.1
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-013, QA-011

## 1. Approval Window

Sama dengan [PHASE-02](PHASE-02.md) §1 (satu window untuk BI-P2 dan BI-P3).

## 2. Log perubahan

| Task    | File berubah                                                                                                                                                                                                                                                         | Ringkasan                                                                                                                                                                                                                                                                                                                                                                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P3-BE-1 | `contracts/src/bug.ts` (`ListMyBugsQuerySchema`, `BugHubItemSchema`, `MyBugsResponseSchema`), `bugService.ts` (`listMyBugs`, `assertBugReadable`), `tasks/internal/taskAccess.ts` (`readableFeatureIdsForActor`), `bugPolicy.ts`, `bugController.ts`, `bugRoutes.ts` | `GET /v1/me/bugs`: bug dari semua Workspace aktif pemanggil, filter Workspace/sumber/status/severity/environment/Feature, hitungan tab (`needsTriage`, `all`), daftar Workspace tempat pemanggil boleh triase. Antrean `needs_triage` terlama dulu. Developer membaca bug yang ditugaskan, yang ia catat, atau di Feature yang boleh dibacanya (`AUTH-013`) — juga untuk `GET …/bugs` dan detail bug. |
| P3-FE-1 | `pages/BugHubPage.tsx`, `organisms/BugHubList.tsx`, `app/App.tsx`, `layout/Sidebar.tsx`, `lib/utils/bugLabels.ts`                                                                                                                                                    | Halaman `/bugs` "Bug & Tiket": tab Perlu triase (hanya bila boleh triase) / Semua, filter di URL, daftar kartu (ponsel) / kolom (desktop), membuka bug di Workspace-nya. Menu "Bug & Tiket" di grup Lainnya.                                                                                                                                                                                          |

## 3. Pemeriksaan yang dijalankan

Dicatat di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                                                                | Alasan                                                                                                                                                                                             | Masih dalam scope? | Persetujuan baru?                                     |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------- |
| Bacaan QA tidak dipersempit ke Feature yang boleh dibacanya; QA tetap membaca semua bug Workspace-nya. | [authorization.md](../authorization.md) menulis "QA ✓ bila boleh membaca Feature", tetapi mempersempitnya membuat QA yang tidak memegang Subtask tidak bisa menriase. Perilaku lama dipertahankan. | Ya                 | **Ya — keputusan Owner** (pertahankan atau persempit) |
| Tombol "+ Catat bug" di Bug Hub belum ada; Developer mencatat dari halaman Subtask.                    | Butuh pemilih Workspace + Feature yang belum ada polanya; AC-4.1 tidak memintanya.                                                                                                                 | Ya                 | Tidak                                                 |

## 5. Hasil

- Satu PR dengan BI-P2. Tanpa migrasi.
