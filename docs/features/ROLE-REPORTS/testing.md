# ROLE-REPORTS — Tahap 5: Test & Review

**Status:** Belum mulai
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005

Pelaksana sudah menjalankan pemeriksaan di bawah; tahap ini dimulai saat CI PR atau verifier lain memeriksanya.
Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C.

## 1. Matriks AC → bukti

| AC     | Phase | Bukti dibutuhkan | Bukti tercapai     | Unit/UI                                               | API/PostgreSQL                                                                           | UAT/runtime                                                                                                 | Status          |
| ------ | ----- | ---------------- | ------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------- |
| AC-1.1 | P1    | E3               | E3                 | `workReportRules.test.ts`                             | `roleSectionsIntegration.test.ts` "AC-1 – AC-4"                                          | —                                                                                                           | Kandidat teruji |
| AC-1.2 | P1    | E3               | E3                 | `workReportRules.test.ts`                             | sama                                                                                     | —                                                                                                           | Kandidat teruji |
| AC-1.3 | P1    | E3               | E3                 | `workReportRules.test.ts`                             | sama                                                                                     | —                                                                                                           | Kandidat teruji |
| AC-1.4 | P1    | E3               | E3                 | `workReportRules.test.ts`                             | "QA: reviews open the own QA Subtask…"                                                   | —                                                                                                           | Kandidat teruji |
| AC-2.1 | P1    | E3 + E4          | E3 + E4 lokal      | `mapRoleSection.test.ts`, `MyWorkReportPage.test.tsx` | "Developer: own turn first…", "Planner: decisions…"                                      | Klik Putuskan, Review, dan Mulai di Chromium lokal                                                          | Kandidat teruji |
| AC-2.2 | P1    | E3               | E3                 | —                                                     | "Every open entry is in exactly one list"                                                | —                                                                                                           | Kandidat teruji |
| AC-2.3 | P1    | E3               | E3                 | —                                                     | "Developer…", "Planner…"                                                                 | —                                                                                                           | Kandidat teruji |
| AC-2.4 | P1    | E3               | E3                 | —                                                     | "Support has no section; the endpoint returns only the caller’s report"; QA kedua kosong | —                                                                                                           | Kandidat teruji |
| AC-3.1 | P1    | E3               | E3                 | `mapRoleSection.test.ts`                              | "Planner: decisions, questions, progress…"                                               | —                                                                                                           | Kandidat teruji |
| AC-3.2 | P1    | E3               | E3                 | —                                                     | sama                                                                                     | —                                                                                                           | Kandidat teruji |
| AC-3.3 | P1    | E3               | E3                 | —                                                     | "QA progress stays in step with the QA completion gate"                                  | —                                                                                                           | Kandidat teruji |
| AC-4.1 | P1    | E4 lokal         | E4 lokal           | `MyWorkReportView.test.tsx`                           | —                                                                                        | Lihat §3                                                                                                    | Kandidat teruji |
| AC-4.2 | P1    | E2 + E3          | E2 + E3            | `MyWorkReportView.test.tsx`                           | "Owner: Planner section…"                                                                | —                                                                                                           | Kandidat teruji |
| AC-4.3 | P1    | E2 + E3          | E2 + E3            | `mapRoleSection.test.ts`                              | `workReportRules.test.ts` (hari libur)                                                   | —                                                                                                           | Kandidat teruji |
| AC-5.2 | P2a   | E2 + E3          | E2 + E3 + E4 lokal | `navAccess.test.ts`, `Sidebar.test.tsx`               | `workspaceOpenSubtasksApiIntegration.test.ts`                                            | Menu akun Owner di Chromium lokal: tanpa Subtask tidak ada, diberi satu Subtask muncul, dikembalikan hilang | Kandidat teruji |

## 2. Outcome pemeriksaan

| Perintah / observasi                                                  | Environment                            | Exit code | Pass / fail / skip / warn      | AC         | Outcome | Tindak lanjut                                                                          |
| --------------------------------------------------------------------- | -------------------------------------- | --------- | ------------------------------ | ---------- | ------- | -------------------------------------------------------------------------------------- |
| `npm --prefix packages/contracts run test`                            | lokal                                  | 0         | 145 / 0 / 0                    | regresi    | sukses  | —                                                                                      |
| `npm --prefix apps/web run test`                                      | lokal                                  | 0         | 1159 / 0 / 0 (197 file)        | AC-2, AC-4 | sukses  | —                                                                                      |
| `npm --prefix apps/api run test:integration`                          | PostgreSQL 16 lokal, migrasi kanonikal | 0         | 958 / 0 / 0                    | AC-1–AC-3  | sukses  | —                                                                                      |
| `npm --prefix apps/web run test:e2e -- folders-reports -g "H09\|H05"` | database sekali pakai, Chrome sistem   | 0         | 4 / 0 / 0 (desktop dan mobile) | AC-4.1     | sukses  | Hanya dua skenario laporan; E2E penuh dijalankan CI                                    |
| `workReportApiIntegration` AC-1.4 sebelum harapan diperbarui          | PostgreSQL 16 lokal                    | 1         | 1 gagal                        | —          | gagal   | Header CSV sengaja bertambah "Dikirim ke QA"; harapan diperbarui dengan alasan di test |
| `npm run validate`                                                    | lokal                                  | 0         | lulus; 13 peringatan lint lama | —          | sukses  | Tidak ada peringatan dari file baru                                                    |
| P2a: `workspaces` dan `mcp` (`node --test`)                           | PostgreSQL 16 lokal                    | 0         | 180 / 0 / 0                    | AC-5.2     | sukses  | Suite API penuh dijalankan CI                                                          |
| P2a: `npm --prefix apps/web run test`                                 | lokal                                  | 0         | 1164 / 0 / 0 (197 file)        | AC-5.2     | sukses  | —                                                                                      |

## 3. Bukti UI (bila UI berubah)

Data: akun dan kerjaan uji di PostgreSQL lokal, dibaca lewat API dengan sesi login. Bukan Production.

| Layar / state | Phone 390 (juga 320)                                         | Tablet 768 dan 1024             | Desktop 1280                                                                                                                       | Keyboard & a11y                                                                   |
| ------------- | ------------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Developer     | [Light](../../screenshots/role-reports-developer-phone.webp) | Tanpa scroll horizontal halaman | [Light](../../screenshots/role-reports-developer-desktop.webp), [Dark](../../screenshots/role-reports-developer-desktop-dark.webp) | Kartu dan baris adalah tombol; fokus pindah ke daftar yang dituju; region bernama |
| QA            | [Light](../../screenshots/role-reports-qa-phone.webp)        | Tanpa scroll horizontal halaman | [Light](../../screenshots/role-reports-qa-desktop.webp), [Dark](../../screenshots/role-reports-qa-desktop-dark.webp)               | Tabel dengan judul kolom dan baris                                                |
| PO            | [Light](../../screenshots/role-reports-po-phone.webp)        | Tanpa scroll horizontal halaman | [Light](../../screenshots/role-reports-po-desktop.webp), [Dark](../../screenshots/role-reports-po-desktop-dark.webp)               | Target sentuh tombol 44 px                                                        |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                   | Temuan                                                                                                                            | Status        |
| --------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Reuse / DRY                 | Baca `workQueue`, `bugs`, `developerReadiness`   | Keputusan Planner, retest, dan kesiapan Developer memakai fungsi yang sudah ada                                                   | resolved      |
| Duplikasi / tumpang tindih  | `testProgress.ts` dan `evaluateQaCompletionGate` | Aturan gate dihitung ulang dengan query kumpulan karena gate asli mengunci baris dan berjalan per Test Case; dijaga test kesamaan | resolved      |
| Kode usang / tidak terpakai | Pencarian pemakaian                              | `PunctualitySummaryGrid`, `AttentionList`, dan fixture lama dihapus                                                               | resolved      |
| Boundary & best practice    | Izin, kontrak, `DATA-005`                        | Tanpa perubahan izin; histori tidak direka                                                                                        | none found    |
| Bukti regresi               | Suite kontrak, web, dan API penuh                | Leader Hub masih memakai aturan lama                                                                                              | follow-up P2b |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil | AC terdampak / gap                                                                                                      |
| ----- | -------------------------- | ----------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| P1    | CI PR #276                 | `verify`, `e2e`, `owner-gate` | Lulus | UAT dengan akun QA dan PO nyata belum dilakukan; data Production baru dibaca untuk akun Developer (lihat release.md §2) |
| P2a   | Belum                      | —                             | —     | Menunggu CI PR                                                                                                          |

Gap yang diterima harus disetujui eksplisit dan dicatat di [release.md](release.md).
