# TEST-CASE-LIST-REQUESTS — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — tidak ada policy yang berubah
**Applicable Policy IDs:** SDLC-001, PERF-001, CONTRACT-001

## Opsi

| Opsi             | Isi                                                      | Pro                                                                                      | Kontra                                                               |
| ---------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A (dipilih)      | `GET …/test-executions` ikut membawa AC setiap Test Case | Satu permintaan untuk berapa pun Test Case; aturan "revisi yang berlaku" dihitung server | Kontrak bertambah satu field opsional                                |
| B                | Naikkan batas permintaan atau hitung per pengguna        | Tanpa mengubah halaman                                                                   | Menyangkut keamanan (Tier 2), dan jumlah permintaan tetap berlebihan |
| Tidak dikerjakan | Biarkan                                                  | Tanpa kerja                                                                              | QA tertahan                                                          |

## Decision Snapshot

Opsi A. Yang dikirim adalah ID AC, dan halaman menerjemahkannya ke kode dari jejak Feature yang sudah
dimuat. Pemeriksaan AC sebelum Aktifkan di halaman dihapus karena server sudah menolaknya
([ADR-057](../../adr/ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md)).

Perubahan satu Test Case hanya memuat ulang daftar, ringkasan QA, dan panel persetujuan. Siklus uji
dan kesiapan Developer tidak dipengaruhi, jadi tidak diminta lagi.

Opsi B tetap terbuka sebagai keputusan terpisah bila batasnya masih sering tercapai.

Rollback: revert commit.
