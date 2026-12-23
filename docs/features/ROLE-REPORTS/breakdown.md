# ROLE-REPORTS — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**Disetujui:** Owner melalui chat, 2026-12-22 — "bisa kita update laporan saya per role ubah uinya sesuai dengan gambar uinya"
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001

## Aturan pemecahan

Mengikuti template: satu PR per phase, setiap phase bisa diuji sendiri, WRA ≤ 8.

## 1. Peta phase

```mermaid
flowchart LR
    P1["P1: Laporan Saya per peran"] --> P2A["P2a: Menu Owner/Admin"]
    P1 --> P2B["P2b: Leader Hub memakai aturan yang sama + Perlu tindakanmu"]
    SLA["Angka SLA dari Owner"] --> P3["P3: Laporan Support"]
    P1 --> P3
```

| Phase | Tujuan (hasil yang bisa dilihat user)                                          | AC                                                         | WRA  | Bergantung pada | Status                                     |
| ----- | ------------------------------------------------------------------------------ | ---------------------------------------------------------- | ---- | --------------- | ------------------------------------------ |
| P1    | Laporan Saya untuk Developer, QA, dan PO sesuai gambar, dengan ketepatan benar | AC-1.1–AC-1.4, AC-2.1–AC-2.4, AC-3.1–AC-3.3, AC-4.1–AC-4.3 | 8/16 | —               | Di Production 2026-12-22 (#276); UAT belum |
| P2a   | Owner/Admin tidak melihat menu Laporan Saya bila hanya mengelola               | AC-5.2                                                     | 4/16 | P1              | Di main 2026-12-22 (#278)                  |
| P2b   | Leader Hub menilai tepat waktu dengan aturan yang sama                         | AC-5.1                                                     | 6/16 | P1              | Di Production 2026-12-23 (#282)            |
| P3    | Laporan Support                                                                | AC-6.1                                                     | 6/16 | P1, angka SLA   | Belum mulai                                |

## 2. Task per phase

### Phase 1 — Laporan Saya per peran

| Task ID | Layer | Pekerjaan                                                          | File/path perkiraan                                                           | AC                           | Bukti selesai                                            | Assignee                  |
| ------- | ----- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------- | ------------------------- |
| P1-BE-1 | BE    | Aturan ketepatan per jenis kerjaan; kategori "Menunggu orang lain" | `packages/contracts/src/myWorkReport.ts`, `modules/myWork/workReportRules.ts` | AC-1.1–AC-1.4                | Unit dengan angka manual + integration PostgreSQL        | Claude                    |
| P1-BE-2 | BE    | `roleSections` untuk Developer, QA, Planner                        | `modules/myWork/roleSections/`, `featureFacts.ts`                             | AC-2.1–AC-2.4, AC-3.1–AC-3.3 | Integration PostgreSQL, termasuk kesamaan dengan gate QA | Claude                    |
| P1-FE-1 | FE    | Halaman per peran sesuai gambar; mapper; semua state               | `features/myWork/`, `organisms/myWorkReport/`, `MyWorkReportPage.tsx`         | AC-2.1, AC-4.1–AC-4.3        | Component test + cek visual 320–1280, Light dan Dark     | Claude                    |
| P1-QA-1 | QA    | E2E browser; UAT akun QA dan PO                                    | `apps/web/e2e/specs/browser-coverage-folders-reports.spec.ts`                 | semua                        | E2E lulus; UAT setelah rilis                             | Claude (E2E), Owner (UAT) |

WRA Phase 1: requirement 1 · lapisan 2 · data 1 · authorization 1 · contract 1 · ketersinggungan 1 · validasi 1 · eksternal 0 = **8/16**

### Phase 2a — Menu Owner/Admin

Dipisah dari Phase 2 pada 2026-12-22 setelah Owner bertanya di chat mengapa menunya masih tampil.

| Task ID  | Layer | Pekerjaan                                                                   | File/path perkiraan                                                                        | AC     | Bukti selesai          | Assignee |
| -------- | ----- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ | ---------------------- | -------- |
| P2a-BE-1 | BE    | Daftar Workspace menyebut apakah pemanggil punya Subtask yang belum selesai | `packages/contracts/src/workspace.ts`, `modules/workspaces/internal/workspaceLifecycle.ts` | AC-5.2 | Integration PostgreSQL | Claude   |
| P2a-FE-1 | FE    | Aturan menu di Sidebar                                                      | `navAccess.ts`, `Sidebar.tsx`                                                              | AC-5.2 | Component + cek visual | Claude   |

### Phase 2b — Leader Hub

| Task ID  | Layer | Pekerjaan                                                                       | File/path perkiraan                        | AC     | Bukti selesai          | Assignee |
| -------- | ----- | ------------------------------------------------------------------------------- | ------------------------------------------ | ------ | ---------------------- | -------- |
| P2b-BE-1 | BE    | Laporan tim, alur, dan kesehatan Feature memakai tanggal kirim; Menunggu review | `modules/leader/`                          | AC-5.1 | Integration PostgreSQL | Claude   |
| P2b-FE-1 | FE    | Tepat waktu per kelompok dan kartu Menunggu review QA di Laporan tim            | `organisms/leaderHub/`, `features/leader/` | AC-5.1 | Component + cek visual | Claude   |

"Perlu tindakanmu" (AC-5.3) dipindah ke [ROLE-WORKLOAD](../ROLE-WORKLOAD/breakdown.md) P3 (AC-4.2), supaya Ikhtisar
tidak diubah dua kali.

WRA Phase 2b: requirement 1 · lapisan 2 · data 0 · authorization 0 · contract 1 · ketersinggungan 1 · validasi 1 · eksternal 0 = **6/16**

### Phase 3 — Laporan Support

| Task ID | Layer | Pekerjaan                       | File/path perkiraan            | AC     | Bukti selesai          | Assignee |
| ------- | ----- | ------------------------------- | ------------------------------ | ------ | ---------------------- | -------- |
| P3-BE-1 | BE    | Bagian Support dengan batas SLA | `modules/myWork/roleSections/` | AC-6.1 | Integration PostgreSQL | Claude   |

## 3. Risiko lintas phase

| Risiko                                                               | Phase | Mitigasi / rollback                                                                                              |
| -------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------- |
| Laporan Saya dan Leader Hub berbeda angka telat di antara P1 dan P2b | P1    | Sampaikan ke Owner; P2b menyusul                                                                                 |
| Penahan sign-off menyimpang dari gate QA bila gate berubah           | P1    | Test kesamaan `testProgress` dengan `evaluateQaCompletionGate`                                                   |
| Laporan lambat untuk Workspace besar                                 | P1    | Satu query per jenis data (antrean keputusan dan retest satu per Workspace), tanpa N+1; periode maksimal 92 hari |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                                          | Kapan akan diminta |
| ----- | ----------------------------------------------------------------------- | ------------------ |
| P1    | PR Tier 2 (Workflow, Policy Registry, ADR); merge men-deploy Production | Saat PR            |
| P2a   | Perubahan menu utama Owner/Admin                                        | Saat PR            |
| P3    | Angka SLA belum ada                                                     | Sebelum mulai      |
