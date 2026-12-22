# ROLE-WORKLOAD — Tahap 5: Test & Review

**Status:** Belum mulai
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005

Pelaksana sudah menjalankan pemeriksaan di bawah; tahap ini dimulai saat CI PR atau verifier lain memeriksanya.
Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI                                                                                     | API/PostgreSQL                                                  | UAT/runtime             | Status          |
| ------ | ----- | ---------------- | -------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------- | --------------- |
| AC-1.1 | P1    | E2               | E2             | `loadRules.test.ts` "Examples of the approved plan"                                         | —                                                               | —                       | Kandidat teruji |
| AC-1.2 | P1    | E2 + E3          | E2 + E3        | `loadRules.test.ts` "Work still left"                                                       | `roleWorkloadIntegration.test.ts`                               | —                       | Kandidat teruji |
| AC-1.3 | P1    | E2 + E3          | E2 + E3        | `loadRules.test.ts` "Capacity", termasuk 51.840 kombinasi hari ini, jadwal, libur, dan cuti | `roleWorkloadIntegration.test.ts`                               | —                       | Kandidat teruji |
| AC-1.4 | P1    | E2 + E3          | E2 + E3        | `loadRules.test.ts` "QA work that waits"                                                    | `roleWorkloadIntegration.test.ts`                               | —                       | Kandidat teruji |
| AC-1.5 | P1    | E3               | E3             | `loadRules.test.ts`                                                                         | "Beban kerja, Ikhtisar, Feature health, and Laporan Saya agree" | UAT Owner setelah rilis | Kandidat teruji |
| AC-1.6 | P1    | E3               | E3             | —                                                                                           | "a new Critical Bug does not change the load"                   | —                       | Kandidat teruji |
| AC-1.7 | P1    | E3               | E3             | —                                                                                           | "queries do not grow with people or weeks"                      | —                       | Kandidat teruji |
| AC-1.8 | P1    | E2 + E4 lokal    | E2 + E4 lokal  | `LeaderWorkloadView.test.tsx`, `LeaderSummaryTab.test.tsx`, `MyWorkReportPage.test.tsx`     | `isOverdue` di `roleWorkloadIntegration.test.ts`                | Lihat §3                | Kandidat teruji |

## 2. Outcome pemeriksaan

| Perintah / observasi                                                                                | Environment                                         | Exit code | Pass / fail / skip / warn                                                       | AC      | Outcome | Tindak lanjut                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------- | ------------------------------------------------------------------------------- | ------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm --prefix packages/contracts run test`                                                          | lokal                                               | 0         | 146 / 0 / 0                                                                     | regresi | sukses  | —                                                                                                                                                                                                                                                                                |
| `npm --prefix apps/web run test`                                                                    | lokal                                               | 0         | 1173 / 0 / 0 (200 file)                                                         | AC-1.8  | sukses  | Setelah `isOverdue` ditambahkan, 10 file `leaderHub` diulang: 52 / 0 / 0                                                                                                                                                                                                         |
| `npm --prefix apps/api run test:integration`                                                        | PostgreSQL 16 lokal yang sudah pernah dipakai suite | 1         | 989 / 1 / 0                                                                     | AC-1    | gagal   | Yang gagal `dataApiLockdownMigration`, bukan bagian perubahan ini. `requirementCodeMigrationIntegration` membuat ulang `requirement_code_renames` tanpa RLS, jadi suite kedua di database yang sama gagal. Dibuktikan: lulus di database baru, gagal setelah test itu dijalankan |
| `dataApiLockdownMigration`, `leader`, `myWork`, `mcp`                                               | database baru, 95 migrasi                           | 0         | 216 / 0 / 0                                                                     | AC-1    | sukses  | —                                                                                                                                                                                                                                                                                |
| `leader`, `myWork`, unit `mcp` setelah `isOverdue` ditambahkan                                      | PostgreSQL 16 lokal                                 | 0         | 156 / 0 / 0                                                                     | AC-1    | sukses  | Suite API penuh dan E2E dijalankan CI                                                                                                                                                                                                                                            |
| Rumus baru dengan jadwal asli akun Developer (Laporan Saya Production, dibaca 2026-12-22 23:24 WIB) | lokal, hanya membaca                                | 0         | Minggu 21 Des: 150% (rumus lama 120%). Bila 25 Des libur: 200% (rumus lama 80%) | AC-1.3  | sukses  | —                                                                                                                                                                                                                                                                                |
| `npm run validate`                                                                                  | lokal                                               | 0         | lulus; 13 peringatan lint lama                                                  | —       | sukses  | —                                                                                                                                                                                                                                                                                |

Harapan test yang berubah: `workReportApiIntegration` AC-2.1 (kerjaan selesai tidak lagi dihitung di hari mendatang) dan
satu Subtask di `leaderTeamLoadApiIntegration` menjadi sedang dikerjakan, supaya persennya tidak bergantung pada hari
test dijalankan.

## 3. Bukti UI (bila UI berubah)

Data: akun dan kerjaan uji di PostgreSQL lokal, dibaca lewat API dengan sesi login. Bukan Production.

| Layar / state      | Phone 390                                              | Tablet 768                      | Desktop 1280                                                                                                           | Keyboard & a11y                                                    |
| ------------------ | ------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Beban kerja        | [Light](../../screenshots/role-workload-p1-phone.webp) | Tanpa scroll horizontal halaman | [Light](../../screenshots/role-workload-p1-desktop.webp), [Dark](../../screenshots/role-workload-p1-desktop-dark.webp) | Setiap sel menyebut orang, minggu, persen, dan yang tidak dihitung |
| Lihat kerjaan      | Daftar satu kolom                                      | —                               | [Light](../../screenshots/role-workload-p1-member.webp)                                                                | "Lewat tenggat" berupa teks, bukan warna saja                      |
| Beban kerja harian | Tanpa scroll horizontal halaman                        | —                               | [Light](../../screenshots/role-workload-p1-my-report.webp)                                                             | Keterangan rencana dan sisa kerjaan berupa teks                    |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                       | Temuan                                                                                         | Status     |
| --------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------- | ---------- |
| Reuse / DRY                 | Pencarian pemakai `computeDailyLoad` | Lima layar memakai `loadRules.ts`; kesiapan Developer memakai `developerReadinessFor`          | resolved   |
| Duplikasi / tumpang tindih  | `teamLoad.ts`, `workload.ts`         | Setiap minggu dulu memuat ulang data yang sama; sekarang sekali untuk semua minggu             | resolved   |
| Kode usang / tidak terpakai | `tsc`, lint                          | Aturan lama dihapus dari `workReportRules.ts`                                                  | resolved   |
| Boundary & best practice    | Izin, `AUTH-011`, `DATA-005`         | Tanpa perubahan izin; kemajuan dan sisa kerjaan masa lalu tidak direka                         | none found |
| Bukti regresi               | Suite kontrak, web, dan API          | Test migrasi kode Requirement meninggalkan tabel tanpa RLS di database test yang dipakai ulang | follow-up  |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil | AC terdampak / gap        |
| ----- | -------------------------- | ----------------------------- | ----- | ------------------------- |
| P1    | Belum                      | —                             | —     | UAT Owner belum dilakukan |
