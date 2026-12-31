# WORK-MUTATION-ROLES — Authorization

**Status:** Menunggu persetujuan
**Applicable Policy IDs:** AUTH-002, AUTH-003, AUTH-009, AUTH-021, AUTH-022, FLOW-014

| Aksi                                        | Owner, Admin, PO                                        | QA Feature itu    | QA lain                                   | Developer     |
| ------------------------------------------- | ------------------------------------------------------- | ----------------- | ----------------------------------------- | ------------- |
| Menyetujui atau mengembalikan kerjaan Dev   | Ya, hanya saat ditinjau                                 | Ya, saat ditinjau | Tidak (`403`)                             | Tidak (`403`) |
| Mengubah draf Test Case dan kriterianya     | Tidak (`403`)                                           | Ya                | Tidak, kecuali draf sendiri tanpa Feature | Tidak (`403`) |
| Menautkan atau melepas dokumen selain Brief | Owner, Admin                                            | Ya                | Tidak (`403`)                             | Tidak (`403`) |
| Melepas atau memberi versi Brief (dokumen)  | Tidak (`400`), pakai jalur Brief                        | Tidak             | Tidak                                     | Tidak         |
| Mengganti pelaksana Subtask selesai         | Tidak (`409`), buka kembali dulu                        | Tidak             | Tidak                                     | Tidak         |
| Mengubah peran anggota                      | Owner dan Admin (`AUTH-018`), setelah kerjaannya kosong | Tidak             | Tidak                                     | Tidak         |
| Memberi izin membuat Task                   | Owner dan Admin, selalu berakhir                        | Tidak             | Tidak                                     | Tidak         |

"QA Feature itu" berarti memegang Subtask QA yang tidak dibatalkan di Feature tersebut, dibaca dari database
di dalam transaksi yang sama. Nama pelaksana yang sudah tidak aktif bisa dibaca semua anggota Workspace;
jawabannya hanya berisi ID dan nama.
