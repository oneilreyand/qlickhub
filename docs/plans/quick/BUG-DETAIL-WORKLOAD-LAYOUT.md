# QUICK — BUG-DETAIL-WORKLOAD-LAYOUT Rapikan detail bug dan dialog kerjaan

**Status:** Disetujui
**WRA:** 2/16 — satu lapisan frontend (1), tata letak dua layar berubah (1); tanpa data, kontrak, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: kartu "Tindak lanjut bug produksi" tidak sejajar dengan kartu lain di detail Bug; judul Subtask di dialog "Kerjaan" (Leader Hub, Beban kerja) terjepit di kolom sempit.
- Bukti: dua tangkapan layar Owner dari Production, 2027-01-01.
- Penyebab: `BugWorkPage` memasang panel tindak lanjut dan triase di luar `TaskDetailPageFrame` dengan `max-w-4xl` sendiri; di `WorkloadMemberDialog` jadwal, label, dan status tidak menyusut sehingga judul mengalah.

## Perubahan

- File/path: `apps/web/src/pages/BugWorkPage.tsx`; `apps/web/src/components/ui/organisms/myTasks/BugWorkView.tsx`; `apps/web/src/components/ui/organisms/ProductionBugFollowUpPanel.tsx`; `apps/web/src/components/ui/organisms/leaderHub/WorkloadMemberDialog.tsx`; `apps/web/src/features/leader/workloadText.ts` (ekspor `dateRange`); test terkait; `apps/web/e2e/specs/bug-detail-layout.spec.ts` (baru); kartu ini.
- Isi: tindak lanjut di sebelah riwayat perbaikan, selebar halaman, bertumpuk di bawah 1024px; panel triase selebar halaman; hasil diharapkan dan hasil aktual berdampingan; label wajib/opsional dan alasan tombol Simpan nonaktif; dialog kerjaan memakai kolom Subtask, Jadwal, Effort, Status dan memisahkan yang lewat tenggat.
- Bukan scope: API, aturan kelengkapan tindak lanjut, hitungan beban, komponen `Modal`.
- Desain: https://claude.ai/artifact/1BftAztML21X4U9T71hByL (privat).

Policy: `UI-001`, `UI-002`.

## Acceptance Criteria → bukti

| AC                                                                                                                                         | Bukti (E-level) | Perintah / observasi                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ---------------------------------------------------------- |
| AC-1: Di 1024px ke atas, tindak lanjut dan riwayat sejajar, sama tinggi, dan tepinya sama dengan kartu di atasnya; di bawah itu bertumpuk. | E4              | `bug-detail-layout.spec.ts`                                |
| AC-2: Panel triase selebar isi halaman Bug.                                                                                                | E4              | `bug-detail-layout.spec.ts`                                |
| AC-3: Alasan Simpan nonaktif tertulis dan terbaca pembaca layar.                                                                           | E2              | `ProductionBugFollowUpPanel.test.tsx`                      |
| AC-4: Judul Subtask panjang paling banyak tiga baris, kolom status lurus, dan yang lewat tenggat punya kelompok sendiri.                   | E2, E4          | `LeaderWorkloadView.test.tsx`, `bug-detail-layout.spec.ts` |

## Approval Window

- Task / baseline: BUG-DETAIL-WORKLOAD-LAYOUT @ d275dbc3
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → PR tanpa merge dan tanpa auto-merge; merge menunggu Owner
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, otorisasi, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2027-01-01 — "ok kerjakan", menjawab usulan mengerjakan kedua layar sesuai gambar lewat PR tanpa merge.

## Hasil

- `npx vitest run` di `apps/web` — exit 0 — 1.230 lulus, 0 gagal (207 file).
- E2E `node apps/web/e2e/run.mjs` (Chromium desktop + iPhone 13, API asli, PostgreSQL 16 sekali pakai) — exit 0 — 148 lulus, 0 gagal, 2 dilewati.
- Lebar 390, 768, 1280, dan 1680px diukur dan dilihat; tema gelap dan terang dilihat.
- Ekspektasi test diubah karena teksnya berubah sesuai desain: label "(wajib)"/"(opsional)", dan tanda "Lewat tenggat" per baris menjadi judul kelompok.
- Tinjauan mutu: `dateRange` dan komponen yang ada dipakai ulang; ikon lama di panel dihapus; tidak ada duplikasi baru.
- PR dan tier: Tier 1 (tidak menyentuh `quality/tier2-paths.txt`), auto-merge tidak dinyalakan.
- Gap: Firefox dan Safari belum dicek; pemeriksaan memakai Node 22, sedangkan repo meminta Node 24 (CI memakai versi repo).
