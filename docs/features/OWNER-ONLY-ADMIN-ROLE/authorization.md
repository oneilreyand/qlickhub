# OWNER-ONLY-ADMIN-ROLE — Authorization

**Status:** Disetujui
**Applicable Policy IDs:** AUTH-002, AUTH-018

| Aksi                                 | Owner | Admin                      | Lainnya |
| ------------------------------------ | ----- | -------------------------- | ------- |
| Memberi peran Admin                  | Ya    | Tidak (`403`)              | Tidak   |
| Mengubah peran seorang Admin         | Ya    | Tidak (`403`)              | Tidak   |
| Menghapus seorang Admin              | Ya    | Tidak (`403`, aturan lama) | Tidak   |
| Memberi batas waktu akses Admin      | Ya    | Tidak (`403`, aturan lama) | Tidak   |
| Mengelola PO, Developer, QA, Support | Ya    | Ya                         | Tidak   |

"Owner" berarti keanggotaan berperan `owner` di Workspace itu. Aturan ditegakkan di server; UI hanya
menyesuaikan (AUTH-002).
