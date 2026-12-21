# QLICKHUB-PRODUCT-MCP — Agent pribadi untuk semua role Qlick Hub

**Status:** Active
**Owner:** Reyand (Owner)
**Last reviewed:** 2026-12-18
**Applicable Policy IDs:** DOC-005, DOC-006, SDLC-001, SDLC-002, DOMAIN-002, DOMAIN-003, DOMAIN-004, AUTH-001, AUTH-002, AUTH-011, FLOW-007, AI-001, AI-006, AI-009, AI-013, DATA-001, CONTRACT-001, TEST-001

Rencana satu server MCP Qlick Hub yang dipakai dari agent pilihan setiap anggota (Claude, Codex,
Antigravity, OpenCode, Gemini CLI, dan client MCP lain). Setiap orang login dengan akunnya sendiri;
hak mengikuti role membership Workspace, bukan nama agent. Keputusan G0–G3 disetujui Owner pada
2026-12-15 pasca-UAT Preview S3; slice **`P1a`** (`PR #190`, migrasi Production `mcp_oauth_store` applied),
slice **`P1b`** (`PR #193`, resource server `/mcp` + metadata RFC 9728 + 4 tool read v1 terfilter `K4`),
slice **`P2`** (`PR #194`, `list_feature_folders`, `get_feature_spec`, `preview_groomed_feature`),
slice **`P3`** (`PR #196`, `publish_feature` atomik + idempotency + audit), dan
slice **`P6`** (`PR #197`, `find_available_assignees` + `check_assignment_conflict`) dan
slice **`P7`** (`PR #202`, `23529e38`, 18 tool read-only `v2` terfilter `K4`) telah
ter-merge ke `main`, slice **`P4/P5`** mengaktifkan `MCP_OAUTH_ENABLED=true` di Production & [setup.md](setup.md) (deployment aktif `600809f6` / `8605337010`), dan slice **`P8a`** (`PR #203`, `600809f6`), **`P8b`** (`PR #206`, `a8449844`), serta **`P9`** (`4` MCP Prompts `K8` terfilter `K4` + panduan [setup.md](setup.md) `v1`–`v3` + batas stateless `listChanged: false`) telah masuk `main` dan aktif di Vercel Production (`https://qlickhub.vercel.app`) bersama **`update_test_case`** (`QA-KPI-DATA` `KD-P1`, `AI-021`). Selanjutnya pada 2026-12-17, Owner menyetujui perluasan **Wave 2 (`P10`–`P16` / `S1`–`S7`)** lewat pilihan `pilih b`, dimulai dari pembaruan G0–G3 diikuti `P10` (`S1`) dan `P11` (`S2`).

Riwayat: v1 (2026-11-03) merancang grooming Owner/PO lalu publish. Pembaruan 2026-11-18 memperluas
rancangan ke semua role sesuai [rencana perluasan](../../plans/QLICKHUB_MCP_ALL_ROLES_PLAN.md);
Owner memilih seluruh rekomendasi K1–K8 serta opsi a untuk K9 dan K10 di [solution.md](solution.md).
Pada 2026-12-15, UAT Preview S3 selesai dan Owner menyetujui G0–G3 beserta Approval Window `P1a`
(opsi 1: migrasi additive `mcp_oauth_store` tanpa `DROP TABLE mcp_spike_oidc_store`). Pada 2026-12-16,
Owner menyetujui Approval Window `P1b` (`PR #193` ter-merge), Approval Window `P2` (`PR #194` ter-merge),
Approval Window `P3` (`PR #196` ter-merge), Approval Window `P6` (`PR #197` ter-merge),
Approval Window `P4/P5` Opsi A (`ok jalankan opsi a`) untuk aktivasi Production & finalisasi panduan koneksi,
Approval Window `P7` (`PR #202` ter-merge),
Approval Window `P8a` (`PR #203` ter-merge, `600809f6`), serta
Approval Window `P8b` (`PR #206` ter-merge, `a8449844`, `10` tool write QA/Bug + `2` tool read prasyarat `get_task_test_executions` & `list_test_case_versions`, WRA `6/16`), serta Approval Window `P9` (`ok jalankan`, 2026-12-17, `4` MCP Prompts `K8` terfilter `K4` + pembaruan [setup.md](setup.md) `v1`–`v3`, WRA `4/16`, `0` migrasi DB).

## Stage Tracker

| Tahap             | Dokumen                                                                                | Status    | Gerbang         | Disetujui oleh / tanggal | Catatan                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------- | --------- | --------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 0 Problem         | [problem.md](problem.md)                                                               | Disetujui | G0              | Owner · 2026-12-15 & 2026-12-17 | Masalah v1–v3 & perluasan Wave 2 (`S1`–`S7`) disetujui                                                        |
| 1 Opsi Solusi     | [solution.md](solution.md)                                                             | Disetujui | G1              | Owner · 2026-12-15 & 2026-12-17 | [Indeks ADR](../../adr/README.md) diterima; keputusan Wave 2 (`pilih b`) dicatat                              |
| 2 PRD             | [product.md](product.md)                                                               | Disetujui | G2              | Owner · 2026-12-15 & 2026-12-17 | AC `REQ-1`–`REQ-9` (v1–v3) & `REQ-10`–`REQ-16` (Wave 2) disetujui                                            |
| 3 Breakdown       | [breakdown.md](breakdown.md)                                                           | Disetujui | G3              | Owner · 2026-12-15 & 2026-12-17 | `P1a`–`P9` selesai; Wave 2 `P10`–`P16` (WRA ≤ 8/16) & Approval Window `P10`/`P11` disetujui                   |
| (shared)          | [contracts.md](contracts.md) · [authorization.md](authorization.md) · [roles/](roles/) | Disetujui | bagian G2       | Owner · 2026-12-15 & 2026-12-17 | Katalog v1–v3 + Wave 2 (`S1`–`S7`), `USER-TICKETS` aktif, & pagar `AI-021`                                   |
| 4 Build           | [phases/](phases/)                                                                     | Disetujui | dalam window G3 | Owner · 2026-12-21              | `P1a`–`P14` (`PR #259`) di `main`; `P15` (`S6`) siap PR Tier 2                                               |
| 5 Test & Review   | [testing.md](testing.md)                                                               | Draft     | G5              | —                        | E2–E3 `P1a`–`P9` & smoke HTTPS Production tercatat; sisa UAT client E4 nyata                                   |
| 6 Release & Close | [release.md](release.md)                                                               | Draft     | G6              | —                        | Runtime v1 aktif di Production pasca Approval Opsi A; penutupan G6 menunggu bukti E4 UAT                       |

## 1. Tujuan dan Pengguna

Anggota tim bekerja dari agent pilihannya tanpa menyalin ulang data ke dan dari aplikasi:
Owner/Admin/PO grooming lalu publish Feature serta memilih assignee dengan cek bentrok; Developer
membaca AC dan mengerjakan subtask; QA mencatat hasil uji dan bug; Owner/Admin membaca ringkasan
Leader. Rilis bertahap: v1 Planner, v2 baca untuk semua role, v3 tulis Dev/QA. Detail:
[problem.md](problem.md).

## 2. Requirement dan Acceptance Criteria

Lihat [product.md](product.md). AC adalah rancangan, bukan hasil uji.

## 3. Alur Lintas Peran

```mermaid
flowchart LR
  A["Agent pilihan user<br/>Claude · Codex · Antigravity · OpenCode · Gemini CLI"] --> O["OAuth: akun Qlick Hub sendiri"]
  O --> M["Server MCP: tool sesuai role + policy backend tiap call"]
  M --> P["Owner/Admin/PO: grooming, cek assignee, publish"]
  M --> D["Developer: baca AC, claim, status, centang AC"]
  M --> Q["QA: test case, run, hasil, bug"]
  M --> L["Owner/Admin: ringkasan Leader (baca)"]
  P --> T["Feature + Brief + Requirement/AC + Subtask"]
  T --> D
  T --> Q
  M -->|ditolak| E["Error terstruktur; tanpa mutasi"]
  M -.->|tidak pernah lewat MCP| X["Sign-off, keputusan rilis, governance, delete, anggota, deploy"]
```

Jalur: [Owner/Admin](roles/owner-admin.md), [PO](roles/po.md), [Developer](roles/developer.md),
[QA](roles/qa.md), [Leader](roles/leader.md).

## 4. Data dan Relasi

Tidak ada tabel domain baru; tool memakai Task, Feature Spec, Requirement/AC, Bug, Test Case, blocker,
dan kapasitas yang sudah ada. Persistensi additive mungkin perlu untuk grant OAuth dan receipt
idempotensi publish. Lihat [contracts.md](contracts.md).

## 5. API dan Shared Contract

Katalog tool usulan v1–v3 dan pemetaan ke endpoint/service: [contracts.md](contracts.md).
Panduan koneksi yang direncanakan: [setup.md](setup.md).

## 6. Authorization

Lihat [authorization.md](authorization.md). OAuth tidak menggantikan membership Workspace dan
tidak ada tool yang memberi hak melebihi REST/UI.

## 7. UI dan Interaction States

Interaksi berlangsung di agent; tidak ada halaman produk baru. Login OAuth memakai browser.
State dan batas UI dijelaskan di [product.md](product.md).

## 8. Pengujian dan Evidence

[test plan](testing.md), [breakdown](breakdown.md), laporan
[v1 docs](../../reports/QLICKHUB_PRODUCT_MCP_DOCS_2026-11-03.md),
[perluasan semua role](../../reports/QLICKHUB_PRODUCT_MCP_ROLES_DOCS_2026-11-18.md),
[spike S0](../../reports/QLICKHUB_MCP_SPIKE_REPORT_2026-11-18.md),
[audit keamanan & multi-agent 2026-12-14](../../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md),
[hardening P0 & UAT lokal 2026-12-15](../../reports/QLICKHUB_MCP_LOCAL_UAT_2026-12-15.md), dan
[UAT Vercel Preview HTTPS S3 2026-12-15](../../reports/QLICKHUB_MCP_PREVIEW_UAT_2026-12-15.md),
[laporan P7 18 tool read-only v2](../../reports/QLICKHUB_MCP_P7_READ_2026-12-16.md),
[laporan P8a 11 tool write v3](../../reports/QLICKHUB_MCP_P8A_WRITE_2026-12-16.md),
[laporan P8b QA & Bug workflow](../../reports/QLICKHUB_MCP_P8B_QA_WRITE_2026-12-16.md),
[laporan P9 MCP Prompts K8](../../reports/QLICKHUB_MCP_P9_PROMPTS_2026-12-17.md), dan
[laporan P10 OAuth Multi-Akun & Manajemen Grant](../../reports/QLICKHUB_MCP_P10_OAUTH_SWITCH_2026-12-17.md),
[laporan P11 Bug Read & Edit Pack](../../reports/QLICKHUB_MCP_P11_BUG_READ_EDIT_2026-12-17.md), dan
[laporan P12 Task, Links & Readiness Pack](../../reports/QLICKHUB_MCP_P12_TASK_READINESS_2026-12-18.md), dan
[laporan P13a Folders, Feature Specs & Requirements](../../reports/QLICKHUB_MCP_P13A_SPECS_REQ_2026-12-18.md), dan
[laporan P13b Product Brief, QA Docs & Traceability](../../reports/QLICKHUB_MCP_P13B_BRIEF_DOCS_TRACE_2026-12-19.md), dan
[laporan P14 QA Test Management Lanjutan](../../reports/QLICKHUB_MCP_P14_QA_ADVANCED_2026-12-19.md), dan
[laporan P15 Leader Hub, Operational & Pribadi](../../reports/QLICKHUB_MCP_P15_LEADER_PERSONAL_2026-12-21.md), dan
[laporan P16 Tiket User / Support](../../reports/QLICKHUB_MCP_P16_TICKETS_2026-12-21.md)
(penutupan G5/G6 menunggu verifikasi akhir Tier 2 & UAT client E4). Keputusan arsitektur &
tata kelola yang disetujui ditautkan dari [solution.md](solution.md) dan
[indeks keputusan arsitektur](../../adr/README.md).

## 9. Release dan Readiness

Lihat [release.md](release.md). UAT Preview S3 lulus pada Antigravity Desktop, Claude Code CLI,
Codex CLI, dan Playwright Chrome; Claude Web/Desktop, Tier B, serta `tools/list_changed` masih
harus diverifikasi saat Build/Staging rilis v1.

## 10. Traceability

Percakapan Owner → Problem → Solution/ADR usulan → REQ/AC → phase BE/FE/QA → kontrak/service →
PostgreSQL evidence + UAT client → keputusan rilis.
[Fondasi Feature Spec](../SIMPLE-UI-DELIVERY-FLOW/contracts.md) menunda MCP ke P9; Feature ini
menjadi tempat perencanaan P9 dan perluasannya, bukan implementasinya.
