# DATA-API-LOCKDOWN — Authorization Matrix

**Applicable Policy IDs:** DOC-005, DATA-007

| Action                     | Aplikasi (`postgres`)  | Data API `anon` | Data API `authenticated` | Backend enforcement and evidence                         |
| -------------------------- | ---------------------- | --------------- | ------------------------ | -------------------------------------------------------- |
| Baca/tulis tabel `public`  | ✓ (pemilik, BYPASSRLS) | ✗               | ✗                        | REVOKE + RLS tanpa policy; `dataApiLockdownMigration`    |
| Tabel yang dibuat kemudian | ✓                      | ✗               | ✗                        | `ALTER DEFAULT PRIVILEGES … REVOKE`; penjaga RLS di test |

Hak akses per role aplikasi (Owner/Admin/PO/Developer/QA/Support) tidak berubah dan tetap
ditegakkan di API.
