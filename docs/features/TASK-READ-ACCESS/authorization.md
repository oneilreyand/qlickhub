# TASK-READ-ACCESS — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-013

Aturan kanonikal: [Architecture §5](../../1_ARCHITECTURE.md#akses-baca-data-task) dan
[ADR-043](../../adr/ADR-043-TASK-SCOPED-READ-ACCESS.md).

| Baca task-scoped (Phase 1)                                                      | Owner/Admin/PO | Dev/QA dengan akses task | Dev/QA tanpa akses task |
| ------------------------------------------------------------------------------- | -------------- | ------------------------ | ----------------------- |
| links, product-brief, documents, activity, acceptance-checks, attachments (GET) | 200            | 200                      | 403                     |
| comments (GET), sejak keputusan Owner 2026-11-16                                | 200            | 200                      | 403                     |

| Baca task-scoped (Phase 2)                                                                                                | Owner/Admin/PO | Dev/QA dengan akses task | Dev/QA tanpa akses task |
| ------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------ | ----------------------- |
| requirements, delivery-trace, test-executions, release-records, readiness, readiness/findings, handoffs (GET)             | 200            | 200                      | 403                     |
| qa-workflow-summary (GET, role QA; tetap hanya QA yang ditugaskan pada Subtask QA), developer-readiness (GET, Subtask QA) | sesuai aturan  | 200                      | 403                     |

| Pintu tingkat Workspace (Phase 3, ADR-062)                                                                           | Owner/Admin/PO | Dev/QA dengan akses Feature | Dev/QA tanpa akses Feature                                  |
| -------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------- | ----------------------------------------------------------- |
| Daftar: activities, tasks, requirements, documents, feature-specs, test-cases, traceability                          | semua          | Feature miliknya            | 200 tanpa isi Feature itu                                   |
| Rincian: requirement, dokumen, Spec dan pertanyaannya, Test Case, run, aktivitas, siklus, sandbox, release-readiness | 200            | 200                         | 403                                                         |
| Tulis komentar; temuan, klarifikasi, posisi, dan masukan kesiapan                                                    | sesuai aturan  | sesuai aturan               | 403                                                         |
| Komentar realtime dan notifikasinya                                                                                  | diterima       | diterima                    | tidak diterima; bila disebut, hanya pemberitahuan tanpa isi |
| Timeline Tim                                                                                                         | dengan judul   | dengan judul                | beban dan tanggal tanpa judul                               |

"Akses task" = ditugaskan pada task, pelapor task, atau memegang Subtask di Feature yang sama.
Non-anggota Workspace tetap ditolak `requireWorkspaceMember`. Mutasi selain yang tertulis di tabel Phase 3 tidak berubah.
