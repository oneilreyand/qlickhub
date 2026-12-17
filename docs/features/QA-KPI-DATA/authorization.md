# QA-KPI-DATA — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-013, RELEASE-002, RELEASE-005, AI-001, AI-021

Status: Disetujui G2 2026-12-17. Akses baca mengikuti aturan yang ada (`AUTH-013` untuk data yang menempel pada
Feature). MCP memakai hak akun yang login (ADR-052).

| Action                                     | Owner / Admin | PO                 | Developer          | QA                           | MCP (agent)          | Backend enforcement and evidence                   |
| ------------------------------------------ | ------------- | ------------------ | ------------------ | ---------------------------- | -------------------- | -------------------------------------------------- |
| Set risiko kritis TC                       | ✓             | ✓ (sama dengan TC) | ✗                  | ✓                            | ✓ sesuai akun        | middleware role TC yang ada; test 403 Dev          |
| Set scope bug                              | ✓             | ✗                  | ✗ (temuan: kosong) | ✓                            | ✓ sesuai akun        | service; test 400/403                              |
| Tindak lanjut bug produksi                 | ✓             | ✗                  | ✗                  | ✓                            | ✓ sesuai akun        | middleware + CHECK sumber; test 403/400            |
| PRD diterima / sudah direview              | ✗             | ✗                  | ✗                  | ✓ bila boleh membaca Feature | ✓ (waktu = sekarang) | middleware `qa` + `AUTH-013`; test 403             |
| Koreksi tanggal PRD                        | ✓ (alasan)    | ✗                  | ✗                  | ✗                            | ✗ tidak ada tool     | middleware; test 403; tidak terdaftar di MCP       |
| Buat Rilis, tambah/lepas fitur, ubah draft | ✓             | ✗                  | ✗                  | ✓                            | ✗                    | middleware; test 403                               |
| Go/No-Go QA                                | ✗             | ✗                  | ✗                  | ✓ hanya QA koordinator Rilis | ✗                    | service cek `qa_coordinator_id`; test 403          |
| Persetujuan PO                             | ✓             | ✓                  | ✗                  | ✗                            | ✗                    | middleware; test 403                               |
| Catat tanggal rilis aktual                 | ✓             | ✗                  | ✗                  | ✓ hanya QA koordinator       | ✗                    | service; test 403                                  |
| Baca Rilis + gate                          | ✓             | ✓                  | ✓                  | ✓                            | ✓ read               | anggota Workspace; bug di dalamnya ikut `AUTH-013` |
| Tulis angka KPI (skor, level, %, gate)     | ✗             | ✗                  | ✗                  | ✗                            | ✗                    | tidak ada endpoint; tes kontrak `AI-021`           |
