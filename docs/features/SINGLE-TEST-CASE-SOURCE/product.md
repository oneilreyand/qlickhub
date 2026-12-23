# SINGLE-TEST-CASE-SOURCE — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalakan")
**Applicable Policy IDs:** SDLC-001, QA-001, QA-002, DATA-005, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                                             | AC                                                                                                                                       | Bukti minimum |
| ----- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| REQ-1 | Test Case dan hasil hanya ditulis lewat Test Management | AC-1.1: tiga route tulis lama menjawab 404 dan tidak mengubah data                                                                       | E3            |
| REQ-1 |                                                         | AC-1.2: `create_requirement_test_case` dan `update_requirement_test_case` tidak muncul untuk peran mana pun                              | E3            |
| REQ-2 | Laporan membaca Test Case QA saja                       | AC-2.1: trace Feature, ringkasan Task Hub, matriks Workspace, dan daftar per Requirement mengabaikan tabel lama; draf tidak dihitung     | E3            |
| REQ-2 |                                                         | AC-2.2: satu Test Case untuk beberapa Requirement dihitung sekali di total Workspace                                                     | E3            |
| REQ-3 | Data yang telanjur masuk dipindahkan                    | AC-3.1: setiap baris menjadi satu draf dengan judul, catatan, Requirement, nomor TC, revisi, dan audit; tidak ada Test Run/Result dibuat | E3            |
| REQ-3 |                                                         | AC-3.2: dijalankan ulang tidak mengubah data; bila satu baris tidak aman dipindahkan, semuanya dibatalkan                                | E3            |

## 2. Peran

Lihat [roles/](roles/).

## 3. User flow

QA membuka draf hasil pindahan, melengkapi langkah dan hasil yang diharapkan, lalu mengaktifkannya
seperti draf lain. Tidak ada alur baru.

## 4. Wireframe

N/A — tidak ada layar baru. Komponen `QaTraceabilityMatrix`, yang saat ini tidak dipasang di halaman
mana pun, menjadi hanya-baca.
