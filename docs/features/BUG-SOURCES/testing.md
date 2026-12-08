# BUG-SOURCES — Tahap 5: Test & Review

**Status:** Berjalan — BI-P1 rilis; BI-P2/BI-P3 kandidat teruji, menunggu verifier G5
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, QA-011, AUTH-013

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC     | Phase        | Bukti dibutuhkan | Bukti tercapai | Unit/UI               | API/PostgreSQL                                                              | UAT/runtime                                                  | Status   |
| ------ | ------------ | ---------------- | -------------- | --------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ | -------- |
| AC-1.1 | P1           | E3               | E3             | —                     | `bugSourcesApiIntegration` AC-1.1/1.3; migrasi up/down/up + backfill        | —                                                            | Kandidat |
| AC-1.2 | P1           | E3               | E3             | —                     | `bugSourcesApiIntegration` AC-1.2 (201 + 400 × 4)                           | —                                                            | Kandidat |
| AC-1.3 | P1           | E3               | E3             | —                     | `bugSourcesApiIntegration` AC-1.1/1.3 (`development` 201, `local` 400)      | —                                                            | Kandidat |
| AC-2.1 | P1           | E3               | E4             | `ReportBugPanel.test` | `bugSourcesApiIntegration` AC-2.1 (read-back, activity, outbox)             | E2E `bug-sources.spec` desktop + ponsel                      | Kandidat |
| AC-2.2 | P1           | E3               | E3             | `bugPolicy.test`      | `bugSourcesApiIntegration` AC-2.2 (5 × 403, tanpa baris)                    | —                                                            | Kandidat |
| AC-2.3 | P1           | E3               | E3             | —                     | `bugSourcesApiIntegration` AC-2.3/3.4 (`assigned_work`, `retest`)           | —                                                            | Kandidat |
| AC-3.4 | P1 (regresi) | E3               | E3             | —                     | `bugSourcesApiIntegration` AC-2.3/3.4 (gate `unverified_bugs` failed)       | —                                                            | Kandidat |
| AC-4.2 | P1           | E2 + E4          | E4             | `ReportBugPanel.test` | —                                                                           | E2E `bug-sources.spec` desktop + ponsel                      | Kandidat |
| AC-3.1 | P2           | E3               | E4             | `BugTriagePanel.test` | `bugTriageApiIntegration` AC-3.1 (400 × 3, 200, activity, antrean Dev, 409) | E2E `bug-sources.spec` triase dari Bug Hub, desktop + ponsel | Kandidat |
| AC-3.2 | P2           | E3               | E3             | `BugTriagePanel.test` | `bugTriageApiIntegration` AC-3.2 (duplikat, bukan bug, gate `passed`)       | —                                                            | Kandidat |
| AC-3.3 | P2           | E3               | E3             | —                     | `bugTriageApiIntegration` AC-3.3 (Dev/PO 403)                               | —                                                            | Kandidat |
| AC-4.1 | P3           | E3 + E4          | E4             | `BugHubList.test`     | `bugHubApiIntegration` (3 Workspace, AUTH-013 Dev, filter, urutan, 403/400) | E2E `bug-sources.spec` Bug Hub, desktop + ponsel             | Kandidat |

## 2. Outcome pemeriksaan

| Perintah / observasi                                                                                                          | Environment                                   | Exit code | Pass / fail / skip / warn                                                | AC                             | Outcome                       | Tindak lanjut                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | --------- | ------------------------------------------------------------------------ | ------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Migrasi `20261208000105` up → down → up dengan 2 bug lama                                                                     | PostgreSQL 16 lokal (cloud)                   | 0         | backfill `qa_test`/`production` benar; down menolak bila ada data triase | AC-1.1                         | sukses                        | CHECK `ck_bugs_triage_outcome` awalnya meloloskan `rejected` tanpa hasil (NULL) — diperbaiki (`IS NOT NULL`), diuji ulang |
| `node --test dist/modules/bugs/__tests__/bugSourcesApiIntegration.test.js`                                                    | PostgreSQL 16 lokal                           | 0         | 6 pass / 0 fail                                                          | AC-1.x, AC-2.x, AC-3.4         | sukses                        | —                                                                                                                         |
| `npm --prefix apps/api run test:integration` (128 file)                                                                       | PostgreSQL 16 lokal                           | 0         | 789 pass / 0 fail / 0 skip                                               | regresi                        | sukses                        | —                                                                                                                         |
| BI-P2/P3: `node --test` `bugTriageApiIntegration` + `bugHubApiIntegration` + `bugSourcesApiIntegration` + `bugApiIntegration` | PostgreSQL 16 lokal                           | 0         | 20 pass / 0 fail                                                         | AC-3.x, AC-4.1                 | sukses                        | —                                                                                                                         |
| BI-P2/P3: `npm --prefix apps/api run test:integration` (131 file)                                                             | PostgreSQL 16 lokal                           | 0         | 794 pass / 0 fail / 0 skip                                               | regresi                        | sukses                        | —                                                                                                                         |
| BI-P2/P3: `npx vitest run` (apps/web, 167 file)                                                                               | jsdom                                         | 0         | 980 pass / 0 fail                                                        | AC-3.x, AC-4.1                 | sukses                        | —                                                                                                                         |
| BI-P2/P3: `npm --prefix apps/web run test:e2e -- specs/bug-sources.spec.ts`                                                   | Chromium desktop + iPhone 13, DB sekali pakai | 0         | 4 pass                                                                   | AC-2.1, AC-3.1, AC-4.1, AC-4.2 | sukses                        | —                                                                                                                         |
| `npx vitest run` (apps/web, 165 file)                                                                                         | jsdom                                         | 0         | 973 pass / 0 fail                                                        | AC-4.2                         | sukses                        | —                                                                                                                         |
| `npm --prefix packages/contracts run test`                                                                                    | node                                          | 0         | 117 pass / 0 fail                                                        | kontrak                        | sukses                        | Test `requirement` dibuat null-aware                                                                                      |
| `npm --prefix apps/web run test:e2e -- specs/bug-sources.spec.ts`                                                             | Chromium desktop + iPhone 13, DB sekali pakai | 1 → 0     | run 1: desktop pass, ponsel fail; run 2: 2 pass                          | AC-2.1, AC-4.2                 | sukses setelah perbaikan test | Run 1: snackbar sukses menutupi baris di ponsel; test menutup snackbar seperti user                                       |
| `npm run typecheck`, `npm run lint`, `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness`                 | lokal                                         | 0         | lint 0 error (16 warning lama); completeness 0 gap baru                  | —                              | sukses                        | —                                                                                                                         |

Kegagalan tidak dihapus dari tabel. Tindak lanjut: perbaiki & ulang, Bug, re-plan, atau Blocked.

## 3. Bukti UI (bila UI berubah)

| Layar / state                                          | Phone           | Tablet      | Desktop              | Keyboard & a11y                        | Link screenshot                              |
| ------------------------------------------------------ | --------------- | ----------- | -------------------- | -------------------------------------- | -------------------------------------------- |
| Subtask → Temuan bug saya (form, daftar, Perlu Triase) | E2E iPhone 13 ✓ | belum dicek | E2E Desktop Chrome ✓ | label form, tombol ≥ 44 px, fokus ring | lampiran Playwright (tidak disimpan di repo) |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope                                                               | Temuan                                                                  | Status                              |
| --------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------- |
| Reuse / DRY                 | grep label severity/status/environment di `apps/web`                         | Label severity dan environment duplikat di `BugWorkView` dan panel baru | resolved — `lib/utils/bugLabels.ts` |
| Duplikasi / tumpang tindih  | `TaskBlockersPanel` sebagai pola panel                                       | Panel baru mengikuti pola yang sama (Card + form inline)                | none found                          |
| Kode usang / tidak terpakai | diff BI-P1                                                                   | none found                                                              | none found                          |
| Boundary & best practice    | `AUTH-013` lewat `assertTaskAccessForActor`; status dipaksa server; CHECK DB | Developer tetap tidak bisa membaca bug orang lain                       | none found                          |
| Bukti regresi               | suite API, web, contracts penuh                                              | 0 fail                                                                  | resolved                            |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil                                              | AC terdampak / gap |
| ----- | -------------------------- | ----------------------------- | -------------------------------------------------- | ------------------ |
| P1    |                            |                               | Accepted / Accepted with gaps / Rejected / Blocked |                    |

Gap yang diterima harus disetujui eksplisit dan dicatat di [release.md](release.md).
