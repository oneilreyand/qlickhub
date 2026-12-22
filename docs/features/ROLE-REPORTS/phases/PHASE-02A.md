# ROLE-REPORTS — Tahap 4: Build Phase 02a — Menu Laporan Saya untuk Owner/Admin

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-5.2
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-001, FLOW-013

## 1. Approval Window

| Item                             | Isi                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P2a-BE-1, P2a-FE-1                                                                                                                                  |
| Branch / baseline commit         | `feat/role-reports-menu` @ `66b09369`                                                                                                               |
| File/path yang diizinkan         | `packages/contracts/src/workspace.ts`, `modules/workspaces/internal/workspaceLifecycle.ts`, `navAccess.ts`, `Sidebar.tsx`, test dan dokumen terkait |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch dan PR → merge oleh Owner                                                                                        |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL, Vitest, cek menu di browser, `npm run validate`                                                                             |
| Risiko & recovery                | revert PR; tanpa migrasi                                                                                                                            |
| Masa berlaku                     | sampai PR dibuat                                                                                                                                    |
| Disetujui                        | Bagian dari G3 2026-12-22 (K9). Owner melalui chat pada hari yang sama: "kenapa masih ada laporan saya untuk rol admin dan/owner"                   |

## 2. Log perubahan

| Task     | File berubah                                                | Ringkasan                                                                              | Commit       |
| -------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------ |
| P2a-BE-1 | `workspace.ts`, `workspaceLifecycle.ts`                     | `GET /v1/workspaces` menambah `hasOpenSubtasks` untuk pemanggil                        | PR phase ini |
| P2a-FE-1 | `navAccess.ts`, `Sidebar.tsx`                               | `showsMyReport`: PO, Developer, dan QA selalu; Owner/Admin hanya bila ikut mengerjakan | PR phase ini |
| SSoT     | Workflow "Laporan Saya", ADR-055 butir 10, UI Design System | Aturan menu; bukti rilis P1 ikut dicatat                                               | PR phase ini |

## 3. Pemeriksaan yang dijalankan

Hasil dan angka ada di [testing.md](../testing.md) §2.

## 4. Deviasi dari rencana

| Deviasi                                                  | Alasan                                                           | Masih dalam scope? | Persetujuan baru?           |
| -------------------------------------------------------- | ---------------------------------------------------------------- | ------------------ | --------------------------- |
| P2 dipecah menjadi P2a dan P2b                           | Aturan menu tidak bergantung pada perubahan Leader Hub           | Ya                 | Tidak                       |
| "Punya Subtask sendiri" dibatasi pada yang belum selesai | Tanpa batas itu, satu Subtask lama membuat menu tampil selamanya | Ya                 | Dikonfirmasi Owner lewat PR |

## 5. Hasil

- PR: Tier 2 — `docs/2_WORKFLOW_AND_ROLES.md`, `docs/adr/**`; tanpa migrasi.
- Lanjut ke [testing.md](../testing.md) untuk tahap 5.
