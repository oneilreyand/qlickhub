# FEAT-PO-CLICKUP-FLOW — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-008, AUTH-009, FLOW-002, RELEASE-002

| Action                        | Owner / Admin   | PO              | Developer                   | QA                          | Backend enforcement and evidence                                                         |
| ----------------------------- | --------------- | --------------- | --------------------------- | --------------------------- | ---------------------------------------------------------------------------------------- |
| Baca Feature & Right Rail     | Diizinkan       | Diizinkan       | Terbatas tugas (`AUTH-013`) | Terbatas tugas (`AUTH-013`) | Ditegakkan endpoint task, release, bugs, comments, dan activity (`AUTH-001`, `AUTH-013`) |
| Edit properti planning inline | Diizinkan       | Diizinkan       | Ditolak                     | Ditolak                     | `PATCH /tasks/:id` menolak non-Planner (`FLOW-002`); UI menampilkan mode baca-saja       |
| Catat Keputusan Rilis PO      | Diizinkan       | Diizinkan       | Ditolak                     | Ditolak                     | `ReleaseAssurancePanel` & endpoint release decision (`RELEASE-002`)                      |
| Kirim / edit / hapus diskusi  | Penulis sendiri | Penulis sendiri | Penulis sendiri             | Penulis sendiri             | `AUTH-008` self-service mutation di backend                                              |

UI visibility is not authorization. Backend policy services in `apps/api/src/policies/` and route middleware enforce every mutation (`AUTH-002`).
