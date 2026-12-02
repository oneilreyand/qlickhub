# LEADER-PIPELINE-HUB — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002

| Action                 | Owner / Admin               | PO  | Developer | QA  | Backend enforcement and evidence                                                                            |
| ---------------------- | --------------------------- | --- | --------- | --- | ----------------------------------------------------------------------------------------------------------- |
| Baca ringkasan Leader  | ✓ (Workspace yang dipimpin) | ✗   | ✗         | ✗   | aturan Leader yang ada; test 403 + filter Workspace                                                         |
| Baca beban per minggu  | ✓ (Workspace yang dipimpin) | ✗   | ✗         | ✗   | sama dengan ringkasan; judul Subtask di Workspace lain disembunyikan (AUTH-011); test 403/401 + redaksi     |
| Baca papan hambatan    | ✓ (Workspace yang dipimpin) | ✗   | ✗         | ✗   | sama dengan ringkasan; pola per kategori tanpa orang; test 403/401/400 + Workspace tak dipimpin tidak bocor |
| Baca detail Feature    | ✓ (Workspace yang dipimpin) | ✗   | ✗         | ✗   | sama dengan ringkasan; Feature di Workspace lain → 404 tanpa judul (AUTH-011); test 404/403/401             |
| Ping PIC               | ✓                           | ✗   | ✗         | ✗   | role check + batas 1 jam; test                                                                              |
| Reassign / ubah jadwal | sesuai endpoint yang ada    | —   | —         | —   | tidak berubah                                                                                               |
