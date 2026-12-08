# BUG-SOURCES — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-013

Status: Draft untuk G2.

| Action                                   | Owner / Admin | PO            | Developer                                 | QA                           | Backend enforcement and evidence            |
| ---------------------------------------- | ------------- | ------------- | ----------------------------------------- | ---------------------------- | ------------------------------------------- |
| Read bug / Bug Hub                       | ✓             | ✓ (Planner)   | ✓ bila boleh membaca Feature (`AUTH-013`) | ✓ bila boleh membaca Feature | filter backend yang ada; test baca per role |
| Catat bug `qa_test` / `production`       | ✓             | ✗             | ✗                                         | ✓                            | middleware role; test 403                   |
| Catat bug `dev_finding` (`needs_triage`) | ✓             | ✗             | ✓ bila boleh membaca Feature              | ✓                            | service: paksa source/status; test 201/403  |
| Triase (terima / duplikat / bukan bug)   | ✓             | ✗             | ✗                                         | ✓                            | middleware role; test 403 Dev/PO            |
| Resolve / retest / reopen                | tidak berubah | tidak berubah | tidak berubah                             | tidak berubah                | test yang ada                               |
