# ROLE-WORKLOAD — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-011

| Action                                                    | Owner / Admin             | PO    | Developer | QA    | Backend enforcement and evidence                                                                       |
| --------------------------------------------------------- | ------------------------- | ----- | --------- | ----- | ------------------------------------------------------------------------------------------------------ |
| Baca Beban kerja dan Ikhtisar                             | ✓ Workspace yang dipimpin | ✗ 403 | ✗ 403     | ✗ 403 | Peran keanggotaan aktif; `leaderWorkloadApiIntegration`                                                |
| Nama, judul, dan rincian di Workspace yang tidak dipimpin | ✗ hanya persen dan jumlah | ✗     | ✗         | ✗     | `AUTH-011`; `roleWorkloadIntegration`, `roleWorkloadLabelsIntegration`, `leaderWorkloadApiIntegration` |
| Baca beban sendiri di Laporan Saya                        | ✓                         | ✓     | ✓         | ✓     | Pemanggil dari sesi; tidak ada parameter user                                                          |

P1 dan P2 tidak mengubah izin. Halaman detail per orang (P2b) memakai aturan baris pertama dan kedua.
