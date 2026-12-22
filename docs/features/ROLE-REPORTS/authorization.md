# ROLE-REPORTS — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-011, AUTH-013, QA-004

| Action                                | Owner / Admin        | PO                   | Developer                   | QA                                          | Backend enforcement and evidence                                                         |
| ------------------------------------- | -------------------- | -------------------- | --------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Baca Laporan Saya                     | ✓ (milik sendiri)    | ✓ (milik sendiri)    | ✓                           | ✓                                           | Pemanggil dari sesi; tidak ada parameter user; tanpa sesi 401; `roleSectionsIntegration` |
| Bagian Feature                        | ✓ Workspace-nya      | ✓ Workspace-nya      | ✗                           | ✗                                           | Peran keanggotaan aktif; Workspace lain tidak muncul; test                               |
| Subtask Developer orang lain (review) | lewat bagian Feature | lewat bagian Feature | ✗                           | hanya Feature tempat ia memegang Subtask QA | `AUTH-013`, `QA-004`; QA tanpa Subtask QA mendapat daftar kosong; test                   |
| Isi pertanyaan di diskusi             | ✓                    | ✓                    | bila boleh membaca task itu | bila boleh membaca task itu                 | `AUTH-013` di query `openQuestions`; test                                                |
| Workspace di luar keanggotaan         | 403                  | 403                  | 403                         | 403                                         | `workReportApiIntegration` AC-1.4                                                        |

Bagian ini hanya membaca. Tombol di laporan membuka halaman kerja yang tetap memeriksa izinnya sendiri.
