# TASK-READ-ACCESS — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh PO
**Disetujui:** Owner (Reyand), 2026-11-12 — persetujuan cakupan pada chat; PRD ini merinci keputusan itu
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, SDLC-001, AUTH-002, AUTH-013, TEST-001

## 1. Tujuan dan pengguna

Batas akses per Feature berlaku sama untuk detail task dan data yang melekat padanya.

## 2. Requirement dan Acceptance Criteria

| Requirement                          | AC    | Given / When / Then                                                                                                                                                                          | Phase |
| ------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| REQ-1 Baca mengikuti akses task      | AC-1  | Developer/QA tanpa penugasan, bukan pelapor, tanpa Subtask di Feature → GET route Phase 1 pada Feature atau Subtask-nya 403 `FORBIDDEN`                                                      | 1     |
| REQ-1                                | AC-2  | Developer/QA yang memegang Subtask → GET route Phase 1 pada Feature dan Subtask saudaranya 200                                                                                               | 1     |
| REQ-1                                | AC-3  | Planner membaca semua task; pelapor membaca task yang ia laporkan → 200                                                                                                                      | 1     |
| REQ-2 Diskusi ikut aturan akses      | AC-4  | Developer/QA tanpa akses task → GET diskusi 403; pemegang Subtask dan planner 200 (Owner 2026-11-16, menggantikan pengecualian awal)                                                         | 2     |
| REQ-3 Tanpa regresi                  | AC-5  | Task tidak ada di Workspace → perilaku not-found yang ada; bentuk respons sukses tidak berubah                                                                                               | 1     |
| REQ-1                                | AC-6  | Sama dengan AC-1 sampai AC-3 untuk requirement task, delivery trace, catatan rilis/sign-off, readiness, handoff                                                                              | 2     |
| REQ-4 Isi Feature di semua pintu     | AC-7  | Dev/QA di luar Feature → riwayat Workspace dan daftar task tidak memuat Feature itu; filter `parentTaskId` ke sana 403                                                                       | 3     |
| REQ-4                                | AC-8  | Sama untuk Requirement, dokumen, Spec dan pertanyaannya, serta matriks keterlacakan: daftar disaring, rincian 403; Requirement bersama tidak membuka Feature lain                            | 3     |
| REQ-4                                | AC-9  | Sama untuk Test Case, run, aktivitas, siklus, sandbox, dan kesiapan rilis gabungan                                                                                                           | 3     |
| REQ-5 Menulis mengikuti membaca (K7) | AC-10 | Dev/QA di luar Feature → menulis komentar atau temuan kesiapan 403                                                                                                                           | 3     |
| REQ-6 Kiriman aplikasi               | AC-11 | Komentar realtime dan notifikasinya hanya sampai ke orang yang boleh membaca saat dikirim, termasuk setelah dikeluarkan atau menjadi Support; yang disebut tanpa akses hanya tahu ia disebut | 3     |
| REQ-7 Timeline Tim (K8)              | AC-12 | Beban dan tanggal tampil untuk semua anggota; judul hanya bila Feature-nya terbaca                                                                                                           | 3     |
| REQ-4                                | AC-13 | MCP menolak dan menyaring dengan aturan yang sama                                                                                                                                            | 3     |

## 3. User flow

Tidak ada alur UI baru. Halaman yang sudah menampilkan "Akses Feature dibatasi" tetap sama; yang
berubah adalah jawaban API bagi pemanggil langsung.

## 4. Wireframe per state

Tidak ada layar baru atau berubah.

### Komponen Atomic

Tidak ada komponen baru.

## 5. Data, contract, authorization

Lihat [contracts.md](contracts.md) dan [authorization.md](authorization.md).

## 6. Di luar scope

Phase 1–2: mutasi, endpoint tingkat Workspace, dan perubahan UI. Phase 3 mencakup endpoint tingkat
Workspace dan menulis komentar atau temuan kesiapan; mutasi lain (K9–K13) dikerjakan terpisah.

## 7. Unknown yang tersisa

Lihat [problem.md](problem.md) §7.
