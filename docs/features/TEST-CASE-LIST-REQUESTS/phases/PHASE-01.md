# TEST-CASE-LIST-REQUESTS — Tahap 4: Build Phase 01 — Daftar hemat permintaan dan "Coba Lagi" yang benar

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-1.3, AC-2.1, AC-2.2, AC-2.3, AC-3.1
**Applicable Policy IDs:** PERF-001, QA-001, UI-001, TEST-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | TEST-CASE-LIST-REQUESTS P1                                                                                             |
| Branch / baseline commit         | `fix/test-case-list-requests` @ `29533e66`                                                                             |
| File/path yang diizinkan         | [breakdown](../breakdown.md) §2, test terkait, dokumen Feature ini, `docs/features/FEATURE_CATALOG.md`, `TODO.md`      |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 1); tanpa merge dan tanpa auto-merge oleh agent                          |
| Pemeriksaan yang akan dijalankan | typecheck, suite API di PostgreSQL bersih, suite web, E2E halaman QA, pengukuran jumlah permintaan, `npm run validate` |
| Risiko & recovery                | Endpoint dipakai halaman QA, Developer, dan MCP; field baru opsional; recovery: revert commit                          |
| Masa berlaku                     | sampai PR dibuat                                                                                                       |
| Disetujui                        | Owner melalui chat, 2026-12-23 23:03 WIB ("ok jalankan") atas rencana perbaikan daftar Test Case dan "Coba Lagi"       |

## 2. Log perubahan

| Task    | Ringkasan                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------- |
| P1-BE-1 | Semua revisi dibaca sekali (tanpa isi definisinya), lalu AC revisi yang berlaku dibaca dalam satu query                 |
| P1-FE-1 | Dua permintaan per Test Case dihapus; siklus uji dan kesiapan Developer tidak diminta ulang saat satu Test Case berubah |
| P1-FE-2 | "Coba Lagi" memuat ulang; jalan keluar ke Tugas Saya menjadi tombol kedua                                               |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Rencana di chat menyebut 3 permintaan per Aktifkan. Hitungan itu belum memasukkan panel persetujuan dan
ringkasan QA. Hasil terukur 4, setelah siklus uji dan kesiapan Developer tidak lagi diminta ulang.
