# USER-TICKETS — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-013

Status: Draft untuk G2. Kolom Support = role baru `support`.

| Action                                      | Owner / Admin | PO                    | Developer             | QA            | Support | Backend enforcement and evidence              |
| ------------------------------------------- | ------------- | --------------------- | --------------------- | ------------- | ------- | --------------------------------------------- |
| Baca daftar/detail tiket (termasuk pelapor) | ✓             | ✗                     | ✗                     | ✓             | ✓       | middleware role; test 403 Dev/PO              |
| Baca ringkasan tiket di bug (tanpa pelapor) | ✓             | ✓ bila boleh baca bug | ✓ bila boleh baca bug | ✓             | ✗       | `AUTH-013` + redaksi; test redaksi            |
| Catat tiket, ubah status, catatan           | ✓             | ✗                     | ✗                     | ✓             | ✓       | test 201/403                                  |
| Jadikan bug / gabung ke bug                 | ✓             | ✗                     | ✗                     | ✓             | ✗       | test 403 Support                              |
| Akses Task/Feature/bug/test/rilis           | sesuai aturan | sesuai aturan         | sesuai aturan         | sesuai aturan | ✗       | middleware role semua modul; matriks test 403 |
