# Feature Catalog

**Status:** Active navigation index
**Last reviewed:** 2026-09-30
**Scope:** seluruh 33 Feature Card legacy dan Feature folder SDLC; bukan backlog, roadmap, atau source of truth policy.

Gunakan katalog ini untuk menemukan Feature, lalu buka kartu sumbernya. Label area dan pembaca
utama membantu navigasi saja; hak akses dan urutan kerja tetap mengikuti
[Workflow and Roles](../2_WORKFLOW_AND_ROLES.md).

## Cara memakai katalog

1. Pilih area produk yang paling dekat dengan kebutuhan Anda.
2. Buka tautan Feature untuk scope, acceptance criteria, contract, dan evidence aslinya.
3. Gunakan [Role Flows](ROLE_FLOWS.md) bila Anda ingin mulai dari tanggung jawab role, bukan area
   produk.

## Status ringkas

- **Active** berarti kartu aktif, bukan otomatis berarti semua bagiannya sudah Production.
- **Development/test** berarti kartu secara eksplisit menyatakan belum Production.
- **Rollout pending / implementation ongoing** berarti status khusus dari kartu sumber.
- **Draft** berarti belum menjadi acuan implementasi aktif.

## 1. Planning, Delivery, dan Task Hub

| Feature                                                                                       | Pembaca utama                         | Tujuan singkat                                                                           | Status                                                                                                 |
| --------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [FEAT-PRD-MERMAID-STUDIO](FEAT-PRD-MERMAID-STUDIO/README.md)                                  | Owner/Admin/PO; member view-only      | Input Mermaid, preview, edit blok tersimpan                                              | Rilis Production; G6 2026-11-11                                                                        |
| [TASK-READ-ACCESS](TASK-READ-ACCESS/README.md)                                                | Owner/Admin/PO; Developer/QA dibatasi | Baca data task mengikuti akses task (AUTH-013)                                           | Phase 1 (#124) dan Phase 2 (#127) di main                                                              |
| [WORK-FOUNDATION](WORK-FOUNDATION/README.md)                                                  | Owner/Admin, PO, Developer, QA        | Kalender kerja, effort Subtask, kapasitas orang, hambatan                                | G0–G3 disetujui; P1–P5 di main (#134, #138)                                                            |
| [WORK-MUTATION-ROLES](WORK-MUTATION-ROLES/README.md)                                          | Semua peran                           | Kerjaan hanya diubah orang yang bertanggung jawab atasnya (AUTH-021, AUTH-022, FLOW-014) | Draf, menunggu persetujuan Owner                                                                       |
| [LEADER-PIPELINE-HUB](LEADER-PIPELINE-HUB/README.md)                                          | Owner/Admin                           | Pipeline SDLC, beban kerja, hambatan, alur & kualitas, laporan tim, detail Feature       | P1–P6, P8–P12 di main; P7 ditunda; G5/G6 menunggu persetujuan                                          |
| [BUG-SOURCES](BUG-SOURCES/README.md)                                                          | Developer, QA, Owner/Admin            | Asal bug, bug temuan Developer, triase QA, Bug Hub lintas sumber                         | Selesai — di Production, G6 diterima dengan gap 2026-12-13                                             |
| [USER-TICKETS](USER-TICKETS/README.md)                                                        | Support, QA, Owner/Admin              | Tiket user, role support, jadikan bug / gabung, riwayat tiket                            | Selesai — di Production, G6 diterima dengan gap 2026-12-13                                             |
| [DATA-API-LOCKDOWN](DATA-API-LOCKDOWN/README.md)                                              | Owner                                 | Data hanya lewat API: RLS menyala, role Data API Supabase dicabut                        | G0–G3 disetujui 2026-12-13; P1 PR                                                                      |
| [MY-WORK-REPORT](MY-WORK-REPORT/README.md)                                                    | Semua role                            | Laporan Saya lintas Workspace                                                            | G0–G3 disetujui; P1–P4 di main; P5 diganti (Laporan dihapus)                                           |
| [ROLE-REPORTS](ROLE-REPORTS/README.md)                                                        | Developer, QA, Owner/Admin, PO        | Laporan Saya per peran: giliran kamu, menunggu orang lain, progres                       | P1 di Production 2026-12-22 (#276); P2a di main (#278); P2b di Production 2026-12-23 (#282); P3 belum  |
| [ROLE-WORKLOAD](ROLE-WORKLOAD/README.md)                                                      | Owner/Admin, Developer, QA, PO        | Beban kerja dari sisa kerjaan dan sisa kapasitas, per peran dan per orang                | G0–G3 disetujui 2026-12-22; P1 di Production 2026-12-23 (#281); P2 kandidat teruji; P2b–P4 belum mulai |
| [Subtask Schedule Within Feature](SUBTASK-SCHEDULE-WITHIN-FEATURE/README.md)                  | Owner/Admin, PO, Developer, QA        | Batas jadwal subtask di dalam Feature dan penanda legacy.                                | G5 lokal Accepted — PR Tier 2/release pending; belum Production                                        |
| [Feature References & Media](FEATURE-REFERENCES-MEDIA/README.md)                              | Owner/Admin, PO, Developer, QA        | Tautan eksternal, galeri gambar, dan video embed di PRD.                                 | Draft — G0–G3 menunggu persetujuan Owner                                                               |
| [Qlick Hub Product MCP](QLICKHUB-PRODUCT-MCP/README.md)                                       | Semua role                            | MCP per role dari agent pilihan; v1–v3 + perluasan Wave 2 (`P10`–`P16`).                 | Active (`P1a`–`P9` di `main`; Wave 2 G0–G3 disetujui)                                                  |
| [Requirement Context Ownership](REQUIREMENT_CONTEXT_OWNERSHIP.md)                             | PO, Developer, QA                     | Menjaga konteks Requirement dan ownership planning.                                      | Active                                                                                                 |
| [Requirement-Guided Subtask Planning](REQUIREMENT_GUIDED_SUBTASK_PLANNING.md)                 | PO, Developer                         | Membuat Subtask dari Requirement dan Acceptance Criteria.                                | Active                                                                                                 |
| [Guarded Mistaken Requirement Deletion](GUARDED_MISTAKEN_REQUIREMENT_DELETION.md)             | PO, Owner/Admin                       | Mengamankan penghapusan Requirement yang salah dibuat.                                   | Active                                                                                                 |
| [My Tasks Created by Me](MY_TASKS_CREATED_BY_ME.md)                                           | PO, Developer, QA                     | Menampilkan pekerjaan yang dibuat pengguna.                                              | Active                                                                                                 |
| [SDLC Quality and Release](SDLC_QUALITY_AND_RELEASE.md)                                       | PO, QA, Owner/Admin                   | Menghubungkan kualitas delivery dengan readiness rilis.                                  | Active — sebagian Production; sebagian development/test                                                |
| [Subtask Schedule Persistence and Late State](SUBTASK_SCHEDULE_PERSISTENCE_AND_LATE_STATE.md) | PO, Developer, QA                     | Menyimpan jadwal Subtask dan status terlambat dari backend.                              | Active                                                                                                 |
| [Task Hub Date and Timeline Accuracy](TASK_HUB_DATE_TIMELINE_ACCURACY.md)                     | PO, Developer, QA                     | Menjaga akurasi tanggal dan timeline Task Hub.                                           | Active                                                                                                 |
| [Task and Subtask Schedule Date Pair](TASK_SCHEDULE_DATE_PAIR.md)                             | PO, Developer, QA                     | Menetapkan pasangan tanggal mulai dan tenggat.                                           | Active                                                                                                 |
| [Workload Conflict and Team Timeline](WORKLOAD_CONFLICT_AND_TEAM_TIMELINE.md)                 | Owner/Admin, PO, Developer            | Menampilkan konflik beban kerja dan timeline tim.                                        | Active                                                                                                 |

## 2. QA, Evidence, Bug, dan Release Readiness

| Feature                                                                               | Pembaca utama     | Tujuan singkat                                   | Status                                             |
| ------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------ | -------------------------------------------------- |
| [QA Assurance Workspace Rollout Controls](QA_ASSURANCE_WORKSPACE_ROLLOUT_CONTROLS.md) | Owner/Admin, QA   | Kontrol rollout QA Workspace.                    | Active — backend lokal; rollout Production pending |
| [QA Assurance Workspace Rollout UI](QA_ASSURANCE_WORKSPACE_ROLLOUT_UI.md)             | QA, PO            | UI rollout QA Workspace.                         | Active — implementation ongoing                    |
| [QA Browser E2E and UAT](QA_BROWSER_E2E_UAT.md)                                       | QA, Developer     | Browser E2E dan UAT terautentikasi.              | Active — development/test, belum Production        |
| [QA Capability-Scoped Queue](QA_CAPABILITY_SCOPED_QUEUE.md)                           | QA, PO            | Antrean QA berdasarkan capability dan deep link. | Active — development/test, belum Production        |
| [QA Contextual Multi-Cycle Retest](QA_CONTEXTUAL_MULTI_CYCLE_RETEST.md)               | QA, Developer     | Retest Bug lintas beberapa siklus.               | Active — development/test, belum Production        |
| [QA E2E Lifecycle Alignment](QA_E2E_LIFECYCLE_ALIGNMENT.md)                           | QA, PO, Developer | Menyelaraskan lifecycle QA end-to-end.           | Active                                             |
| [QA Language and Append-only History](QA_LANGUAGE_AND_APPEND_ONLY_HISTORY.md)         | QA, Developer, PO | Bahasa QA dan histori Bug/retest append-only.    | Active — development/test, belum Production        |
| [QA Nonfinancial QRIS Sandbox](QA_NONFINANCIAL_QRIS_SANDBOX.md)                       | QA, Developer     | Sandbox QA QRIS nonfinansial.                    | Active                                             |
| [QA Prevalidated Completion and Sign-off](QA_PREVALIDATED_COMPLETION_SIGNOFF.md)      | QA, PO            | Validasi penyelesaian dan QA sign-off.           | Active — development/test, belum Production        |
| [QA Progressive Disclosure](QA_PROGRESSIVE_DISCLOSURE.md)                             | QA                | Menyederhanakan informasi QA secara bertahap.    | Active — development/test, belum Production        |
| [QA Test Case Quick Authoring](QA_TEST_CASE_QUICK_AUTHORING.md)                       | QA                | Penulisan Test Case cepat dan edge case.         | Active                                             |
| [QA UI/UX Simplification](QA_UI_UX_SIMPLIFICATION.md)                                 | QA, PO            | Penyederhanaan antarmuka QA.                     | Active                                             |
| [QA Workflow Summary](QA_WORKFLOW_SUMMARY.md)                                         | QA, PO            | Ringkasan workflow QA.                           | Active — development/test, belum Production        |
| [QA XLSX Import Mapping Recovery](QA_XLSX_IMPORT_MAPPING_RECOVERY.md)                 | QA, PO            | Pemulihan mapping impor XLSX Test Case.          | Draft                                              |

## 3. Workspace, Membership, dan Collaboration

| Feature                                                               | Pembaca utama   | Tujuan singkat                                     | Status                         |
| --------------------------------------------------------------------- | --------------- | -------------------------------------------------- | ------------------------------ |
| [MEMBER-ACCESS-HUB](MEMBER-ACCESS-HUB/README.md)                      | Owner/Admin     | Tim & Akses lintas Workspace, akses berbatas waktu | G0–G3 disetujui; P1–P6 di main |
| [Discussion Author-Only Mutation](DISCUSSION_AUTHOR_ONLY_MUTATION.md) | Semua role      | Membatasi perubahan Discussion pada penulisnya.    | Active                         |
| [Multi-Workspace Member Access](MULTI_WORKSPACE_MEMBER_ACCESS_UX.md)  | Owner/Admin, PO | Akses anggota pada banyak Workspace.               | Active                         |
| [Workspace Permanent Deletion](WORKSPACE_PERMANENT_DELETION.md)       | Owner/Admin     | Penghapusan permanen Workspace dengan guard.       | Active                         |

## 4. Security dan Reliability

| Feature                                                                                         | Pembaca utama          | Tujuan singkat                                          | Status |
| ----------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------- | ------ |
| [Mobile Web Push Reliability](MOBILE_WEB_PUSH_RELIABILITY.md)                                   | Owner/Admin, Developer | Keandalan push notification web mobile.                 | Active |
| [Rate-limit User Feedback](RATE_LIMIT_USER_FEEDBACK.md)                                         | Developer, QA          | Umpan balik yang dapat ditindaklanjuti saat rate limit. | Active |
| [SEC-05 One-Time Token URL Hardening](SEC_05_ONE_TIME_TOKEN_URL_HARDENING.md)                   | Developer, Owner/Admin | Hardening URL token sekali pakai.                       | Active |
| [SEC-06 Credential Reset and Session Revocation](SEC_06_CREDENTIAL_RESET_SESSION_REVOCATION.md) | Owner/Admin, Developer | Reset kredensial dan pencabutan sesi.                   | Active |
| [SEC-07 Credential Security Audit](SEC_07_CREDENTIAL_SECURITY_AUDIT.md)                         | Owner/Admin, Developer | Audit keamanan kredensial.                              | Active |
| [SEC-08 PostgreSQL Rate Limit](SEC_08_POSTGRESQL_RATE_LIMIT.md)                                 | Developer, QA          | Rate limit PostgreSQL untuk link preview.               | Active |

## 5. AI Assistance

| Feature                                               | Pembaca utama | Tujuan singkat                                | Status                                                           |
| ----------------------------------------------------- | ------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| [AI Task Generator Modal](AI_TASK_GENERATOR_MODAL.md) | PO, Developer | Membantu membuat Feature dan Task melalui AI. | Archived (UI dan endpoint dihapus; bantuan AI ada di tahap Plan) |

## 6. Feature folder (SDLC)

| Feature                                                              | Pembaca utama            | Tujuan singkat                                                                                           | Status                                                    |
| -------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| [DOC-PORTAL](DOC-PORTAL/README.md)                                   | Semua role               | Portal dokumentasi lokal dan completeness check dokumen.                                                 | Active                                                    |
| [QA-DESK-SIMPLIFY](QA-DESK-SIMPLIFY/README.md)                       | QA, PO, Developer        | Baseline kesiapan otomatis dan siklus Test Case QA.                                                      | Draft — rilis, smoke test                                 |
| [RELEASE-DEADLOCK-A1-A2](RELEASE-DEADLOCK-A1-A2/README.md)           | QA, PO                   | Penolakan QA/PO saat gate evidence gagal dan gate Bug.                                                   | Draft                                                     |
| [UI-WORKSPACE-REFRESH](UI-WORKSPACE-REFRESH/README.md)               | Semua role               | Refresh terpadu Ringkasan, Task Hub, Tugas Saya, dan Laporan.                                            | Draft — G0–G2 disetujui                                   |
| [SIMPLE-UI-DELIVERY-FLOW](SIMPLE-UI-DELIVERY-FLOW/README.md)         | Semua role               | UI sederhana, alur Plan → PRD → Task → Apply, Tugas Saya per peran, dan rilis Production terverifikasi.  | Draft — G0/G1 menunggu persetujuan                        |
| [DEADLINE-REMINDER-CRON](DEADLINE-REMINDER-CRON/README.md)           | Owner/Admin, Developer   | Pengingat deadline harian dari Supabase Cron, bukan browser.                                             | Draft                                                     |
| [E2E-SDLC-FLOW](E2E-SDLC-FLOW/README.md)                             | PO, Developer, QA        | Satu Feature berjalan dari ide sampai Keputusan Rilis lewat UI; gerbang uji per Requirement di API.      | Active                                                    |
| [E2E-BROWSER-COVERAGE](E2E-BROWSER-COVERAGE/README.md)               | QA, Owner, PO            | Browser E2E untuk auth, Workspace, Task Hub, folder, Laporan Saya, Leader Hub, dan matriks gap UAT.      | Active — verifikasi berjalan                              |
| [LEGACY-AI-GENERATOR-REMOVAL](LEGACY-AI-GENERATOR-REMOVAL/README.md) | Owner, Developer         | Hapus endpoint AI Task Generator lama; AI hanya di tahap Plan.                                           | Draft — G0–G3 disetujui                                   |
| [OWNER-ONLY-ADMIN-ROLE](OWNER-ONLY-ADMIN-ROLE/README.md)             | Owner, Admin             | Hanya Owner yang memberi, mengubah, atau menghapus peran Admin (AUTH-018).                               | Draft — G0–G3 disetujui                                   |
| [FEAT-PO-CLICKUP-FLOW](FEAT-PO-CLICKUP-FLOW/README.md)               | PO, Owner/Admin, Dev, QA | Redesign UI flow PO bergaya ClickUp: Feature Split-View, Task Hub, Subtask Detail & Beranda PO.          | Active — Selesai (PR #205–#237; G6 2026-12-18)            |
| [QA-KPI-DATA](QA-KPI-DATA/README.md)                                 | QA, PO, Owner/Admin      | Data kerja QA untuk KPI 2027: risiko kritis TC, scope bug, tanggal PRD, Rilis per produk.                | Draft — G0/G1 disetujui                                   |
| [BE-HYGIENE-TIER2](BE-HYGIENE-TIER2/README.md)                       | Owner/Admin, Developer   | Pembersihan DRY, export mati/berlebih, literal role, dan error envelope pada jalur Tier 2 backend.       | Active — Selesai (PR #225)                                |
| [BE-HYGIENE-TIER2-P2](BE-HYGIENE-TIER2-P2/README.md)                 | Owner/Admin, Developer   | Konsolidasi `ADMIN_ROLES`, pensiun alias `formatProblemDetails`, dan sisa `any`/tanggal di jalur Tier 2. | Active — Selesai (PR #232)                                |
| [BATCH-DELIVERY-TRACE](BATCH-DELIVERY-TRACE/README.md)               | Semua role (non-support) | Ringkasan jejak delivery batch (`GET /delivery-trace-summary`) untuk menghilangkan N+1 di Task Hub.      | Active — Phase 01 (PR #263/#267 merged; E4 OK, tunggu G6) |
| [SESSION-CHECK-RESILIENCE](SESSION-CHECK-RESILIENCE/README.md)       | Semua peran              | Gangguan jaringan atau server tidak mengeluarkan pengguna; sesi yang berakhir menyebut alasannya.        | Draft — G0–G3 disetujui 2026-12-23; menunggu PR           |
| [BUG-VERIFY-WITH-EVIDENCE](BUG-VERIFY-WITH-EVIDENCE/README.md)       | QA, PO, Support          | QA memverifikasi bug yang tidak berasal dari hasil uji, dengan bukti tersegel.                           | Draft — rencana menunggu merge Owner                      |
| [AUTH-SINGLE-QUERY](AUTH-SINGLE-QUERY/README.md)                     | Owner/Admin, Developer   | Gabung validasi sesi dan profil user menjadi satu query DB di `authenticate` dan `/v1/auth/session`.     | Active — Phase 01 (PR #265 merged; E4 OK, tunggu G6)      |
| [TASK-DESCRIPTION-LIMIT](TASK-DESCRIPTION-LIMIT/README.md)           | Semua role               | Batas deskripsi Feature/Subtask 20.000 karakter, penghitung di form, dan pesan galat yang jelas.         | Draft — G0–G3 disetujui                                   |
| [SINGLE-TEST-CASE-SOURCE](SINGLE-TEST-CASE-SOURCE/README.md)         | QA, PO, Owner/Admin      | Test Case hanya bersumber dari Test Case QA; jalur tulis lama dihapus dan sisa datanya menjadi draf.     | Draft — P1, P2 rilis 2026-12-23; P3 menunggu PR           |
| [TEST-CASE-LIST-REQUESTS](TEST-CASE-LIST-REQUESTS/README.md)         | QA                       | Daftar Test Case membawa AC-nya dalam satu permintaan, jadi banyak draf bisa diaktifkan tanpa tertahan.  | Draft — G0–G3 disetujui 2026-12-23; menunggu PR           |

## Format Feature ke depan

Feature lintas-role baru memakai [folder template](_template/README.md): satu `README.md` dengan
diagram dan navigasi, ditambah dokumen `roles/`, contract, authorization, dan testing. Kartu
legacy di atas tidak dipindahkan oleh katalog ini; migrasi per kartu memerlukan approval terpisah.
