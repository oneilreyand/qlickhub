# ROLE-WORKLOAD — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner; persetujuan ini sekaligus Approval Window untuk phase pertama
**Disetujui:** Owner melalui chat, 2026-12-22 — "ok setuju" atas "saya mulai gambar serta WL-1 di branch terpisah"
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001

## Aturan pemecahan

Mengikuti template: satu PR per phase, setiap phase bisa diuji sendiri, WRA ≤ 8.

## 1. Peta phase

```mermaid
flowchart LR
    P1["P1: Rumus benar di semua layar"] --> P2["P2: Beban kerja per peran"]
    G["Gambar disetujui"] --> P2
    P2 --> P2B["P2b: Detail per orang"]
    P2 --> P3["P3: Antrean PO + Perlu tindakanmu"]
    SLA["Angka SLA dari Owner"] --> P4["P4: Support"]
```

| Phase | Tujuan (hasil yang bisa dilihat user)                                     | AC             | WRA  | Bergantung pada | Status                                     |
| ----- | ------------------------------------------------------------------------- | -------------- | ---- | --------------- | ------------------------------------------ |
| P1    | Angka beban menghitung sisa kerjaan dan sisa kapasitas di semua layar     | AC-1.1–AC-1.8  | 7/16 | —               | Di Production 2026-12-23 (#281); UAT belum |
| P2    | Label dengan alasan, Perbaikan, Antrean, Uji ulang, rincian per Workspace | AC-2.1–AC-2.3  | 8/16 | P1, gambar      | Kandidat teruji, menunggu merge            |
| P2b   | Halaman detail per orang                                                  | AC-3.1, AC-3.2 | 5/16 | P2              | Belum mulai                                |
| P3    | Antrean PO per Workspace dan "Perlu tindakanmu" (dari ROLE-REPORTS P2b)   | AC-4.1, AC-4.2 | 5/16 | P2              | Belum mulai                                |
| P4    | Support dengan batas SLA                                                  | AC-5.1         | 5/16 | Angka SLA       | Belum mulai                                |

Setelah P2 berjalan 4–6 minggu, angka 15 poin, 80%, 60%, dan 2 hari kerja ditinjau dengan data tim.

## 2. Task per phase

### Phase 1 — Rumus benar

| Task ID | Layer | Pekerjaan                                                                    | File/path perkiraan                                                                              | AC            | Bukti selesai               | Assignee |
| ------- | ----- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------- | --------------------------- | -------- |
| P1-BE-1 | BE    | Satu aturan beban: sisa kerjaan, kapasitas, minggu kerja                     | `modules/myWork/loadRules.ts`                                                                    | AC-1.1–AC-1.4 | Unit dengan angka manual    | Claude   |
| P1-BE-2 | BE    | Leader Hub dan Laporan Saya memakai aturan itu, dimuat sekali per permintaan | `modules/leader/teamLoad.ts`, `workload.ts`, `leaderPipeline.ts`, `modules/myWork/workReport.ts` | AC-1.5–AC-1.7 | Integration PostgreSQL      | Claude   |
| P1-FE-1 | FE    | Keterangan rumus, yang tidak dihitung, tanda lewat tenggat                   | `organisms/leaderHub/`, `organisms/myWorkReport/`                                                | AC-1.8        | Component test + cek visual | Claude   |
| P1-QA-1 | QA    | UAT Owner: bandingkan dengan keadaan tim                                     | —                                                                                                | AC-1.5        | Setelah rilis               | Owner    |

WRA Phase 1: requirement 1 · lapisan 2 · data 0 · authorization 0 · contract 1 · ketersinggungan 2 · validasi 1 · eksternal 0 = **7/16**

### Phase 2 — Beban kerja per peran

| Task ID | Layer | Pekerjaan                                         | File/path perkiraan    | AC            | Bukti selesai          | Assignee |
| ------- | ----- | ------------------------------------------------- | ---------------------- | ------------- | ---------------------- | -------- |
| P2-BE-1 | BE    | Antrean per orang, label, rincian per Workspace   | `modules/leader/`      | AC-2.1–AC-2.3 | Integration PostgreSQL | Claude   |
| P2-FE-1 | FE    | Tab Beban kerja dan panel Ikhtisar sesuai gambar  | `organisms/leaderHub/` | AC-2.1        | Component + cek visual | Claude   |
| P2-QA-1 | QA    | UAT Owner: catat orang yang labelnya terasa salah | —                      | AC-2.1        | Setelah rilis          | Owner    |

WRA Phase 2: requirement 1 · lapisan 2 · data 0 · authorization 1 · contract 1 · ketersinggungan 2 · validasi 1 · eksternal 0 = **8/16**

### Phase 2b — Detail per orang

| Task ID  | Layer | Pekerjaan                    | File/path perkiraan              | AC             | Bukti selesai                      | Assignee |
| -------- | ----- | ---------------------------- | -------------------------------- | -------------- | ---------------------------------- | -------- |
| P2b-BE-1 | BE    | Endpoint detail satu anggota | `modules/leader/`                | AC-3.1, AC-3.2 | Integration PostgreSQL + uji akses | Claude   |
| P2b-FE-1 | FE    | Halaman detail               | `pages/`, `organisms/leaderHub/` | AC-3.1         | Component + cek visual             | Claude   |

### Phase 3 — Antrean keputusan

| Task ID | Layer | Pekerjaan                                             | File/path perkiraan                     | AC             | Bukti selesai          | Assignee |
| ------- | ----- | ----------------------------------------------------- | --------------------------------------- | -------------- | ---------------------- | -------- |
| P3-BE-1 | BE    | Antrean PO per Workspace; keputusan untuk Owner/Admin | `modules/leader/`, `modules/workQueue/` | AC-4.1, AC-4.2 | Integration PostgreSQL | Claude   |
| P3-FE-1 | FE    | Bagian Menunggu keputusan PO dan Perlu tindakanmu     | `organisms/leaderHub/`                  | AC-4.1, AC-4.2 | Component + cek visual | Claude   |

### Phase 4 — Support

| Task ID | Layer | Pekerjaan                                 | File/path perkiraan | AC     | Bukti selesai          | Assignee |
| ------- | ----- | ----------------------------------------- | ------------------- | ------ | ---------------------- | -------- |
| P4-BE-1 | BE    | Tiket terbuka dan batas SLA per Workspace | `modules/leader/`   | AC-5.1 | Integration PostgreSQL | Claude   |

## 3. Risiko lintas phase

| Risiko                                                 | Phase | Mitigasi / rollback                                                    |
| ------------------------------------------------------ | ----- | ---------------------------------------------------------------------- |
| Angka semua orang berubah dalam satu hari              | P1    | Beri tahu tim sebelum merge; revert PR                                 |
| Subtask lama yang tidak pernah ditutup menaikkan beban | P1    | Rapikan dari "Lihat kerjaan", yang kini menandai kerjaan lewat tenggat |
| Label dibaca sebagai nilai kinerja                     | P2    | Label selalu disertai alasan dan hanya terlihat Owner/Admin            |

## 4. Stop condition yang sudah terlihat

| Phase | Stop condition                                                          | Kapan akan diminta                   |
| ----- | ----------------------------------------------------------------------- | ------------------------------------ |
| P1    | PR Tier 2 (Workflow, Policy Registry, ADR); merge men-deploy Production | Saat PR                              |
| P2    | Gambar belum disetujui                                                  | Sebelum mulai (disetujui 2026-12-23) |
| P4    | Angka SLA belum ada                                                     | Sebelum mulai                        |
