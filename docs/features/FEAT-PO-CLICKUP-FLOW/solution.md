# FEAT-PO-CLICKUP-FLOW — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner (2026-12-16)
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — tetap mematuhi ADR-035 (halaman Feature dengan Sidebar tetap, tanpa mengubah kebijakan atau otorisasi)
**Applicable Policy IDs:** AI-006, SDLC-001, UI-001, UI-004

## 1. Kondisi sekarang

`FeatureDetailPage.tsx` merender `TaskDetailDrawer` dengan `layout="page"` (yang membungkus `TaskDetailPageFrame`) lalu menaruh `ReleaseAssurancePanel` di bawahnya. `TaskDetailDrawer` menempatkan `FeatureStageStepper` di toolbar dan menggunakan `FeatureStageLayout` (2 kolom) hanya pada beberapa tab tertentu, sehingga ketika berpindah tahap atau membuka Keputusan Rilis, konteks properti, diskusi, aktivitas, dan bug tidak selalu berdampingan.

## 2. Opsi

|                              | Opsi A: ClickUp Split-View Bertahap (5 Slice)                                                                                         | Opsi B: Rombak Sekaligus (Big Bang)                                                           | Opsi 0: Tidak Dikerjakan                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Ringkasan                    | Pecah menjadi 5 phase vertical slice; Phase 1 merombak shell Feature Detail (Properties Bar + Stepper ringkas + Sticky Context Rail). | Ubah seluruh halaman PO (Feature Detail, Task Hub, Subtask, Inbox, Beranda) dalam 1 PR besar. | Biarkan layout saat ini tanpa perubahan. |
| Pro                          | Risiko rendah, mudah direview, setiap slice teruji dan bisa dirilis bertahap.                                                         | Perubahan serentak di semua layar.                                                            | Nol effort.                              |
| Kontra                       | Perlu 5 iterasi PR.                                                                                                                   | PR terlalu besar, rawan regresi test dan konflik diff besar.                                  | Friksi UX PO tetap ada.                  |
| Lapisan terdampak (FE/BE/DB) | FE only (Phase 1–5; opsional reuse endpoint existing)                                                                                 | FE only (seluruh halaman sekaligus)                                                           | —                                        |
| Data / migrasi               | Tidak ada                                                                                                                             | Tidak ada                                                                                     | —                                        |
| Authorization                | Tidak berubah (`AUTH-002`, `FLOW-002`)                                                                                                | Tidak berubah                                                                                 | —                                        |
| Shared contract              | Tidak berubah                                                                                                                         | Tidak berubah                                                                                 | —                                        |
| Estimasi WRA                 | Program 6/16; Phase 1 = 3/16                                                                                                          | 11/16                                                                                         | —                                        |
| Risiko & rollback            | Sangat rendah; revert per PR slice.                                                                                                   | Tinggi jika terjadi regresi lintas route.                                                     | Masalah tetap ada.                       |

## 3. Rekomendasi

Pilih **Opsi A** — mulai dari **Phase 1 (Feature Detail Split-View: Properties Bar + Stepper Ringkas + Sticky Context Rail)** karena memberi dampak langsung paling besar pada alur PO dengan WRA rendah (`3/16`) dan zero backend risk.

## 4. Dampak policy

- [x] Tidak mengubah policy → tidak perlu ADR
- [ ] Mengubah policy → tidak berlaku

## 5. Keputusan

**Dipilih:** Opsi A — oleh Owner, 2026-12-16, pesan `ok jalakan phase 1`
**Ditolak:** Opsi B (terlalu besar dalam satu PR) dan Opsi 0 (tidak menyelesaikan friksi alur PO).
