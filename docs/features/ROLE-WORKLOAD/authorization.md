# ROLE-WORKLOAD — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-011

| Action                                         | Owner / Admin             | PO    | Developer | QA    | Backend enforcement and evidence                                      |
| ---------------------------------------------- | ------------------------- | ----- | --------- | ----- | --------------------------------------------------------------------- |
| Baca Beban kerja dan Ikhtisar                  | ✓ Workspace yang dipimpin | ✗ 403 | ✗ 403     | ✗ 403 | Peran keanggotaan aktif; `leaderWorkloadApiIntegration`               |
| Judul kerjaan di Workspace yang tidak dipimpin | ✗ hanya jumlah            | ✗     | ✗         | ✗     | `AUTH-011`; `roleWorkloadIntegration`, `leaderWorkloadApiIntegration` |
| Baca beban sendiri di Laporan Saya             | ✓                         | ✓     | ✓         | ✓     | Pemanggil dari sesi; tidak ada parameter user                         |

P1 tidak mengubah izin. Halaman detail per orang (P2b) memakai aturan baris pertama dan kedua.
