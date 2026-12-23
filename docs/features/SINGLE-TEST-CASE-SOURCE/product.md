# SINGLE-TEST-CASE-SOURCE — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalakan")
**Applicable Policy IDs:** SDLC-001, QA-001, QA-002, DATA-005, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                                               | AC                                                                                                                                                               | Bukti minimum |
| ----- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| REQ-1 | Test Case dan hasil hanya ditulis lewat Test Management   | AC-1.1: tiga route tulis lama menjawab 404 dan tidak mengubah data                                                                                               | E3            |
| REQ-1 |                                                           | AC-1.2: `create_requirement_test_case` dan `update_requirement_test_case` tidak muncul untuk peran mana pun                                                      | E3            |
| REQ-2 | Laporan membaca Test Case QA saja                         | AC-2.1: trace Feature, ringkasan Task Hub, matriks Workspace, dan daftar per Requirement mengabaikan tabel lama; draf tidak dihitung                             | E3            |
| REQ-2 |                                                           | AC-2.2: satu Test Case untuk beberapa Requirement dihitung sekali di total Workspace                                                                             | E3            |
| REQ-3 | Data yang telanjur masuk dipindahkan                      | AC-3.1: setiap baris menjadi satu draf dengan judul, catatan, Requirement, nomor TC, revisi, dan audit; tidak ada Test Run/Result dibuat                         | E3            |
| REQ-3 |                                                           | AC-3.2: dijalankan ulang tidak mengubah data; bila satu baris tidak aman dipindahkan, semuanya dibatalkan                                                        | E3            |
| REQ-4 | Draf dapat dilengkapi sampai aktif di web                 | AC-4.1: aktivasi tanpa AC ditolak server (422) dan tombol Aktifkan terkunci disertai alasan                                                                      | E3            |
| REQ-4 |                                                           | AC-4.2: QA yang ditugaskan memilih AC pada draf; pemetaan tersimpan di revisi terbaru; AC Test Case aktif tetap terkunci tanpa menghalangi field lain            | E3            |
| REQ-4 |                                                           | AC-4.3: deskripsi tampil di halaman ubah dan halaman uji                                                                                                         | E3            |
| REQ-4 |                                                           | AC-4.4: saat memuat, daftar tidak menulis "Belum ada Test Case"                                                                                                  | E2            |
| REQ-5 | Impor Test Case mengikuti kewenangan dan aturan revisi QA | AC-5.1: pratinjau, koreksi baris, ambil Google Sheets, dan simpan impor ditolak (403) untuk Owner, Admin, PO, dan Developer; riwayat impor tetap terbaca Planner | E3            |
| REQ-5 |                                                           | AC-5.2: Test Case baru dari impor, API, dan MCP selalu draf; permintaan langsung aktif ditolak tanpa menyimpan apa pun                                           | E3            |
| REQ-5 |                                                           | AC-5.3: mode perbarui membuat revisi aktif baru untuk Test Case yang sudah dijalankan, mengubah di tempat yang belum, dan menyalin pemetaan AC                   | E3            |
| REQ-5 |                                                           | AC-5.4: baris yang isinya sama dilewati, sel kosong tidak mengubah isi, dan baris yang ditolak tidak membatalkan baris lain                                      | E3            |

## 2. Peran

Lihat [roles/](roles/).

## 3. User flow

QA membuka draf hasil pindahan, melengkapi langkah dan hasil yang diharapkan, lalu mengaktifkannya
seperti draf lain. Tidak ada alur baru.

## 4. Wireframe

N/A — tidak ada layar baru. Komponen `QaTraceabilityMatrix`, yang saat ini tidak dipasang di halaman
mana pun, menjadi hanya-baca.
