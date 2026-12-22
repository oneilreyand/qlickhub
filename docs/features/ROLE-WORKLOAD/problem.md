# ROLE-WORKLOAD — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh PO/Owner
**Disetujui:** Owner melalui chat, 2026-12-22, setelah membaca rencana dan bukti di bawah
**Applicable Policy IDs:** SDLC-001, FLOW-011, FLOW-013

## 1. Masalah

Angka beban tim menyembunyikan orang yang kerjaannya menumpuk, dan memakai satu ukuran untuk semua peran. Owner dan
Admin tidak bisa memakainya untuk memutuskan siapa yang perlu dibantu.

## 2. Bukti masalah

| Bukti                                                                                                                                                      | Sumber                                                                            | Level |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----- |
| Subtask yang lewat tenggat sebelum minggu ini bernilai 0% (XL telat 0%, XL minggu ini 53%)                                                                 | `teamLoad.ts` pada `8885684b`; fungsi asli dijalankan                             | E2    |
| Hari libur tidak mengurangi kapasitas, cuti mengurangi (93% dibanding 117% untuk kerjaan yang sama)                                                        | `computeDailyLoad` pada `8885684b`                                                | E2    |
| Subtask yang selesai atau sedang direview tetap dihitung penuh                                                                                             | `computeDailyLoad` pada `8885684b`                                                | E2    |
| Subtask QA yang belum bisa diuji ikut dihitung                                                                                                             | `teamLoad.ts` tidak membaca kesiapan Developer                                    | E1    |
| Subtask yang jadwalnya hanya jatuh di hari libur hilang. Dengan jadwal asli akun Developer, mengisi 25 Des sebagai libur menurunkan beban dari 120% ke 80% | Laporan Saya di Production lewat MCP 2026-12-22 23:24 WIB; fungsi asli dijalankan | E2    |
| Bug, review, dan retest tidak terlihat di Beban kerja; PO hanya tampil bila punya Subtask                                                                  | `workload.ts`                                                                     | E1    |

## 3. Siapa yang terdampak

| Role          | Situasi                                       | Seberapa sering       | Dampak                                            |
| ------------- | --------------------------------------------- | --------------------- | ------------------------------------------------- |
| Owner / Admin | Memilih siapa yang bisa menerima kerjaan baru | Mingguan              | Memberi kerjaan ke orang yang sebenarnya menumpuk |
| Developer     | Punya Subtask telat, tertulis "Ringan"        | Setiap ada yang telat | Mendapat kerjaan tambahan                         |
| QA            | Antrean review dan retest tidak terlihat      | Setiap hari           | Terlihat longgar padahal antreannya panjang       |

## 4. Bila tidak dikerjakan

Kerjaan terus diberikan ke orang yang salah, dan sebagian Feature salah ditandai Berisiko atau justru terlewat.

## 5. Metrik sukses

| Metrik                                                        | Baseline saat ini | Target           | Cara mengukur                             |
| ------------------------------------------------------------- | ----------------- | ---------------- | ----------------------------------------- |
| Subtask belum selesai yang hilang dari beban tanpa keterangan | Ada               | 0                | Uji sapuan jadwal dan hari libur (AC-1.3) |
| Orang yang labelnya terasa salah menurut Owner                | `unknown`         | ≤ 1 per 10 orang | UAT Owner setelah P2                      |

## 6. Batasan dan di luar scope

- Tidak ada skor, peringkat, atau penilaian per orang.
- Tidak ada poin untuk bug atau review, dan tidak ada pemindahan kerjaan otomatis.
- Batas 80% dan 60% belum bisa diatur per Workspace.

## 7. Unknown

| Pertanyaan                                                      | Mengapa penting                              | Siapa bisa menjawab         |
| --------------------------------------------------------------- | -------------------------------------------- | --------------------------- |
| Apakah 15 poin, 80%, 60%, dan 2 hari kerja cocok untuk tim ini? | Angka awal, belum dari data tim              | Data 4–6 minggu setelah P2  |
| Berapa Subtask lama yang tidak pernah ditutup?                  | Akan menaikkan beban pelaksananya setelah P1 | Owner / Admin di Leader Hub |
