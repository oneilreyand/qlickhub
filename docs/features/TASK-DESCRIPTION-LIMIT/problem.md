# TASK-DESCRIPTION-LIMIT — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-22 ("ok jalankan")
**Applicable Policy IDs:** SDLC-001, CONTRACT-001, UI-001

## 1. Masalah

Deskripsi Subtask yang memuat diagram Mermaid bergaya gagal disimpan karena melewati 5.000 karakter.
Form tidak menunjukkan batas itu, dan pesan galatnya tidak menyebut kolom maupun angkanya.

## 2. Bukti masalah

| Bukti                                                                                                                                     | Sumber                                                                | Level |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----- |
| `PATCH /v1/workspaces/:workspaceId/tasks/:taskId` di Production menjawab 400 `description: String must contain at most 5000 character(s)` | Laporan pengguna, 2026-12-22                                          | E4    |
| Teks yang ditolak 6.161 karakter; blok Mermaid-nya saja 5.133                                                                             | Teks lampiran laporan, dihitung sebagai unit UTF-16 (sama dengan Zod) | E2    |
| Untuk 400, web hanya menampilkan "Data yang diisi belum valid…"                                                                           | `apps/web/src/lib/api/apiClient.ts` @ 471b4285                        | E1    |
| Kolom `tasks.description` bertipe `TEXT`; 5.000 hanya aturan validasi                                                                     | `apps/api/src/db/models/task.ts` @ 471b4285                           | E1    |

## 3. Siapa yang terdampak

| Role           | Situasi                                       | Seberapa sering                    | Dampak                                       |
| -------------- | --------------------------------------------- | ---------------------------------- | -------------------------------------------- |
| PO             | Menulis scope Feature/Subtask dengan diagram  | `unknown`; satu laporan 2026-12-22 | Teks harus dipangkas tanpa tahu berapa       |
| Developer / QA | Memperbarui deskripsi Subtask yang ditugaskan | `unknown`                          | Sama; skenario uji bergambar tidak tersimpan |

## 4. Bila tidak dikerjakan

Pengguna memangkas diagram dengan coba-coba atau memindahkannya ke luar Qlick Hub.

## 5. Metrik sukses

Deskripsi sepanjang laporan tersimpan utuh; teks di atas batas baru dijelaskan di form sebelum
permintaan dikirim.

## 6. Batasan dan di luar scope

Batas komentar, catatan review, isian Plan/PRD, dan draf AI tetap seperti sekarang.
