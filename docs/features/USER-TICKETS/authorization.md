# USER-TICKETS — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-013

Status: Disetujui G2 2026-12-08; ditegakkan di TK-P1 (`AUTH-017`) dan TK-P2/P3 (bukti: `ticketBugLinkApiIntegration`). Kolom Support = role baru `support`.

| Action                                      | Owner / Admin | PO                    | Developer             | QA            | Support | Backend enforcement and evidence              |
| ------------------------------------------- | ------------- | --------------------- | --------------------- | ------------- | ------- | --------------------------------------------- |
| Baca daftar/detail tiket (termasuk pelapor) | ✓             | ✗                     | ✗                     | ✓             | ✓       | middleware role; test 403 Dev/PO              |
| Baca ringkasan tiket di bug (tanpa pelapor) | ✓             | ✓ bila boleh baca bug | ✓ bila boleh baca bug | ✓             | ✗       | `AUTH-013` + redaksi; test redaksi            |
| Catat tiket, ubah status, catatan           | ✓             | ✗                     | ✗                     | ✓             | ✓       | test 201/403                                  |
| Jadikan bug / gabung ke bug                 | ✓             | ✗                     | ✗                     | ✓             | ✗       | test 403 Support                              |
| Akses Task/Feature/bug/test/rilis           | sesuai aturan | sesuai aturan         | sesuai aturan         | sesuai aturan | ✗       | middleware role semua modul; matriks test 403 |

**Perubahan 2026-12-12 (Owner, setelah verifier G5):** notifikasi diskusi Task tidak lagi sampai ke
anggota `support`. Mention ke anggota `support` ditolak (400), fallback `@channel` melewatkan
`support`, penerima akhir disaring (anggota yang dipindah ke `support` tetapi masih assignee/reporter
Task lama tidak menerima apa pun), dan pemilih mention di web tidak menampilkan `support`.
