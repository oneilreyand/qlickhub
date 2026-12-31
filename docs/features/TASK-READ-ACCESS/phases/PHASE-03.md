# TASK-READ-ACCESS — Tahap 4: Build Phase 03 — Isi Feature di semua pintu

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-7 sampai AC-13
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AI-020, AUTH-013, AUTH-016, QA-011, TEST-001

## 1. Approval Window

- Baseline: `main` @ `b00d05a5`; branch `fix/feature-read-access`.
- Persetujuan: Owner, chat 2026-12-27 (K6–K8) dan 2026-12-31 "ok jalankan yang sudah kita rencanakan".
- Path: `apps/api/src/modules/**` yang disebut di §2 beserta test-nya, `taskDocument.ts` (tipe relasi),
  `featureSpecPolicy.ts` (komentar), `docs/**` terkait, `TODO.md`.
- Urutan: aturan → test gagal → perubahan → test. Push dan PR draf disetujui 2026-12-31; merge menunggu Owner.
- WRA: 6/16 — layer 1, authorization 2, ketersinggungan 2, validasi 1; tanpa migrasi atau perubahan kontrak.

## 2. Log perubahan

- `featureContentAccess.ts`: satu tempat untuk menentukan Feature, Requirement, dokumen, Test Case, dan run yang
  terbaca. `taskReaderUserIds` di `taskAccess.ts` menentukan penerima kiriman.
- Pemakainya: riwayat Workspace, daftar task, Requirement, dokumen, Spec dan pertanyaannya, Test Case, run,
  aktivitas, siklus uji, sandbox, keterlacakan, kesiapan rilis gabungan, dan Timeline Tim. MCP memakai service
  yang sama.
- `requireTaskReadAccess` pada tulis komentar dan temuan/masukan kesiapan.
- ID task tujuan relasi tidak lagi ada di riwayat (RFA-055).
- Temuan yang ditutup: RFA-008, 010, 016, 025, 026, 046, 055, 056, 072, 073, 082, 095, 173. Ditemukan saat
  mengerjakan dan ikut ditutup: notifikasi komentar membawa judul dan isi ke orang tanpa akses (RFA-189).

## 3. Pemeriksaan yang dijalankan

Lihat [../testing.md](../testing.md).

## 4. Deviasi dari rencana

Notifikasi komentar tidak ada di daftar temuan awal, tetapi akarnya sama. `releases/eligible-features` sengaja
tidak diubah (ADR-062).

## 5. Hasil

Kandidat teruji dalam PR draf; belum ada verifikasi independen atau rilis.
