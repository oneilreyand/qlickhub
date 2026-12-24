# QUICK — BUG-RETEST-KEEPS-CYCLE "Mulai retest" tidak lagi mengganti siklus uji aktif untuk bug tanpa hasil uji

**Status:** Selesai
**WRA:** 2/16 — satu halaman web dan satu tampilan (1), unit test dan E2E (1); API, kontrak, data, migrasi, dan otorisasi tidak berubah (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: bug tanpa hasil uji asal (temuan Developer, bug production, bug dari tiket, bug yang dicatat QA tanpa Test Run) menampilkan tombol "Mulai retest" kepada setiap QA. Saat ditekan, halaman membuat siklus uji baru untuk kandidat perbaikan, lalu API menolak retest dengan 409.
- Dampak: siklus aktif QA menjadi `superseded`. Hasil yang sudah lulus tidak lagi dihitung, sehingga QA Subtask kembali tertahan `scoped_result_missing` dan `acceptance_criteria_uncovered`, padahal tidak ada retest yang terjadi.
- Gejala lain: pesan 409 menyuruh "Catat retest secara manual", tetapi tidak ada cara mencatat retest manual di aplikasi.
- Bukti: E2E lokal di `main` @ `29533e66`, satu klik mengubah status siklus dari `in_progress` menjadi `superseded`; `BugWorkPage.tsx` memanggil `createQaTestCycle` sebelum `createRetestRun`.

## Perubahan

- File/path:
  - `apps/web/src/pages/BugWorkPage.tsx` — tombol hanya ditawarkan bila bug punya run uji asal; siklus tidak dibuat tanpa run asal;
  - `apps/web/src/components/ui/organisms/myTasks/BugWorkView.tsx` — menjelaskan mengapa bug berstatus Menunggu retest belum bisa di-retest;
  - `apps/web/src/lib/api/conflictMessages.ts` — dua pesan tidak lagi menyebut retest manual yang tidak ada;
  - test dan E2E di bagian bukti; kartu ini.
- Bukan scope: cara memverifikasi bug tanpa hasil uji. Itu mengubah `QA-008` dan butuh ADR serta migrasi, jadi dikerjakan terpisah.

Policy: `QA-006`, `QA-008`, `UI-001`, `UI-003`, `TEST-001`, `SDLC-002`.

## Acceptance Criteria → bukti

| AC                                                                                                              | Bukti (E-level) | Perintah / observasi                                                     |
| --------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| AC-1: membuka bug production yang sudah diperbaiki tidak mengubah siklus uji aktif, dan tombol retest tidak ada | E3              | E2E `bug-retest-needs-result` (desktop + ponsel); `BugWorkPage.test.tsx` |
| AC-2: halaman bug menjelaskan alasannya selama status Menunggu retest                                           | E3              | E2E yang sama; `BugWorkPage.test.tsx`                                    |
| AC-3: retest bug yang berasal dari hasil uji tetap berjalan sampai terverifikasi                                | E3              | E2E `qa-page-work` F (desktop + ponsel); `BugWorkPage.test.tsx`          |

## Approval Window

- Task / baseline: BUG-RETEST-KEEPS-CYCLE @ `29533e66`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1); tanpa merge dan tanpa auto-merge oleh agent
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah API, kontrak, data, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-24 01:10 WIB — "kamu saja yang kerjakan semuanya bisa?" atas usulan Urutan 0 sampai PR tanpa merge.

## Hasil

- `npm --prefix apps/web run test` — 1.203 lulus (202 file), 0 gagal.
- E2E `bug-retest-needs-result` dan `qa-page-work` F di PostgreSQL 16 sekali pakai — 4/4 lulus (desktop + ponsel). Tampilan dilihat di 1280 px dan 390 px, tema gelap.
- `npm run validate` — exit 0.
- Kontrol negatif: di kode `main`, klik "Mulai retest" pada skenario yang sama mengubah siklus `in_progress` menjadi `superseded` dan membuat satu siklus baru.
- Dua fixture lama di `BugWorkPage.test.tsx` memakai bug tanpa QA Subtask asal, padahal API selalu menolak retest seperti itu. Fixture diberi run asal; harapannya tidak berubah.
- Tinjauan kualitas: komponen `Alert` dipakai ulang; tidak ada kode yang jadi usang; tab Bug di halaman Feature (`BugExperiencePanel`) tidak membuat siklus, jadi tidak diubah.
- PR dan tier: Tier 1.
- Gap: E2E penuh dijalankan CI. Lebar tablet dan tema terang belum dilihat. Belum diuji dengan akun QA di Production.
