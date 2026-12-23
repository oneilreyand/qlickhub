# SESSION-CHECK-RESILIENCE — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, CONTRACT-001, AUTH-001

Tidak ada perubahan skema data, migrasi, atau `packages/contracts`.

| Keadaan di route dengan `authenticate`                       | Sebelum                       | Sesudah                                      |
| ------------------------------------------------------------ | ----------------------------- | -------------------------------------------- |
| Cookie atau sesi habis                                       | 401 `UNAUTHORIZED`            | 401 `SESSION_EXPIRED`                        |
| Sesi dicabut                                                 | 401 `SESSION_OVERRIDDEN`      | Sama                                         |
| Tanpa cookie, cookie palsu, pengguna terhapus, peran berubah | 401 `UNAUTHORIZED`            | Sama                                         |
| Database gagal saat memeriksa sesi                           | 401 `UNAUTHORIZED`, tanpa log | 500 `INTERNAL_SERVER_ERROR`, tercatat di log |

`GET /v1/auth/session` dapat mengirim `Set-Cookie` baru bila cookie berumur lebih dari lima menit.
Isi responsnya tidak berubah.

Ini memperbarui AC-3 di [AUTH-SINGLE-QUERY](../AUTH-SINGLE-QUERY/product.md). MCP memakai autentikasi
OAuth sendiri dan tidak terpengaruh.
