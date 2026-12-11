# BUG-SOURCES — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-013

Status: Disetujui G2 2026-12-08. Baca Developer (BI-P3): bug yang ditugaskan kepadanya, yang ia catat sendiri, atau di Feature yang boleh dibacanya (`AUTH-013`). Baca QA: masih semua bug Workspace — penyempitan ke `AUTH-013` menunggu keputusan Owner ([PHASE-03](phases/PHASE-03.md) §4).

| Action                                    | Owner / Admin | PO            | Developer                                 | QA                            | Backend enforcement and evidence                                                    |
| ----------------------------------------- | ------------- | ------------- | ----------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------- |
| Read bug / Bug Hub                        | ✓             | ✓ (Planner)   | ✓ bila boleh membaca Feature (`AUTH-013`) | ✓ bila boleh membaca Feature  | filter backend yang ada; test baca per role                                         |
| Catat bug `qa_test` / `production`        | ✓             | ✗             | ✗                                         | ✓                             | middleware role; test 403                                                           |
| Catat bug `dev_finding` (`needs_triage`)  | ✓             | ✗             | ✓ bila boleh membaca Feature              | ✓                             | service: paksa source/status; test 201/403                                          |
| Triase (terima / duplikat / bukan bug)    | ✓             | ✗             | ✗                                         | ✓                             | middleware role; test 403 Dev/PO                                                    |
| Pilihan Requirement triase (kode + judul) | ✓             | ✗             | ✗                                         | ✓ walau tidak membaca Feature | middleware role + service `needs_triage`; `bugTriageApiIntegration` 200/403/404/409 |
| Resolve / retest / reopen                 | tidak berubah | tidak berubah | tidak berubah                             | tidak berubah                 | test yang ada                                                                       |

**Perubahan 2026-12-11 (Owner, chat "boleh" atas opsi A):** QA yang tidak memegang Subtask di Feature
tidak bisa menerima temuan Developer, karena panel triase memuat Requirement lewat
`GET …/tasks/:taskId/requirements` yang dijaga `AUTH-013` (403 → daftar kosong). Diperbaiki dengan
`GET …/bugs/:bugId/triage-options` yang hanya membuka kode dan judul Requirement Feature bug itu untuk
peran yang boleh triase; `AUTH-013` untuk Task tidak berubah.
