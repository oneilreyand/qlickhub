# SINGLE-TEST-CASE-SOURCE — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalakan")
**Applicable Policy IDs:** SDLC-001, QA-001, QA-002, QA-007

## 1. Masalah

Test Case tersimpan di dua tempat. Tabel lama `requirement_test_cases` sudah digantikan `test_cases`
sejak migrasi 52, tetapi API dan MCP masih bisa menulis ke sana. QA tidak bisa menjalankan isinya,
gate rilis tidak membacanya, dan statusnya bisa diubah menjadi `passed` tanpa Test Run atau bukti.

## 2. Bukti masalah

| Bukti                                                                                                          | Sumber                                                   | Level |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----- |
| 16 Test Case untuk REQ-042, REQ-043, REQ-044 masuk ke tabel lama pada 2026-12-22 14:59 WIB, semuanya `pending` | MCP `get_workspace_traceability`, workspace `essential`  | E1    |
| Owner/Admin/PO/QA dapat membuat baris dan mengubah status tanpa Test Run                                       | `traceabilityRoutes.ts`, `mcpWriteService.ts` @ 23fe7e6c | E1    |
| Baris lama ikut dihitung di cakupan dan "Lulus %" Feature                                                      | `traceabilityService.ts` @ 23fe7e6c                      | E1    |
| Matriks Workspace hanya membaca tabel lama, sehingga Test Case QA tidak terhitung                              | `getWorkspaceTraceabilityMatrix` @ 23fe7e6c              | E1    |

## 3. Siapa yang terdampak

| Role | Situasi                                               | Seberapa sering               | Dampak                   |
| ---- | ----------------------------------------------------- | ----------------------------- | ------------------------ |
| QA   | Test Case yang dibuat agent tidak muncul di QA Desk   | Setiap kali tool lama dipakai | Harus menulis ulang      |
| PO   | "Lulus %" dapat berasal dari status yang diisi manual | Selama ada baris lama         | Gambaran kualitas keliru |

## 4. Bila tidak dikerjakan

Agent terus menulis ke tempat yang salah, dan status lulus tanpa bukti tetap mungkin.

## 5. Metrik sukses

Tidak ada jalur tulis ke tabel lama, dan 16 data tersebut dapat dibuka QA sebagai draf.

## 6. Unknown

| Hal                                | Cara membuktikan                                                             |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| Akun dan alat yang membuat 16 data | Tidak tercatat (jalur lama tidak menulis audit); tidak menghalangi perbaikan |
