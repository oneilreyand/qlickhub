# QLICKHUB_MCP_P9_PROMPTS — Laporan Slice P9 (`MCP Prompts` `K8` & Panduan `v1`–`v3`)

## Task

`QLICKHUB-PRODUCT-MCP-P9`: implementasi Slice `P9` (`4` `MCP Prompts` `K8 = A` terfilter `K4`, deklarasi jujur kapabilitas stateless `tools.listChanged: false` & `prompts.listChanged: false`, pembaruan panduan [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) untuk `v1`–`v3` semua role, serta ceklis E4 UAT client Tier A/B), tanpa migrasi database (`0` migrasi) dan tanpa perubahan UI (`0` perubahan `apps/web`).

## Outcome

Server MCP Qlick Hub kini menyediakan **`4` MCP Prompts (`K8 = A`)** yang difilter oleh role aktif non-arsip PostgreSQL (`K4`) sesuai `deriveMcpRoleCapabilities`:

- `planner_grooming` (`isPlanner`: `owner`, `admin`, `po`)
- `developer_subtask` (`isDeveloper`: `dev`)
- `qa_verification` (`isQa`: `qa`)
- `leader_overview` (`isLeader`: `owner`, `admin`)

Setiap prompt menautkan SSoT tanpa menyalin prose kebijakan, memagari data/argumen sebagai `UNTRUSTED DATA` (`ADR-052`), menegaskan konfirmasi eksplisit sebelum mutasi (`K3 = a`), serta menjaga batas UI-only `K6`. Server `/mcp` juga mendeklarasikan secara jujur `capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }` untuk transport stateless JSON HTTP (`responseMode: 'json'`) sehingga akun `support`-only atau Workspace terarsip menerima `prompts: []` bersih tanpa `-32601`.

## Work assurance

- **SDLC stage and path (`SDLC-001`):** Stage 4 Build / E2–E3 `P9` disetujui dalam Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md) (jalur Standar, G0–G3 `Disetujui` Owner, Phase [PHASE-09](../features/QLICKHUB-PRODUCT-MCP/phases/PHASE-09.md)); penutupan G5/G6 Feature induk tetap menunggu UAT client E4 nyata pada Production oleh Owner/QA.
- **Work Readiness Assessment:** `4/16`, `Ready` (Kejelasan `0`, Lapisan `0`, Data/Migrasi `0`, Authorization `1`, Shared contract `1`, Ketersinggungan `1`, Validasi `1`, Eksternal `0` untuk cakupan Build E2 + E3 `P9`; E4 UAT client Tier A/B & prompt injection nyata di Production tetap di fase E4 pasca-deploy).
- **User plan approval:** Disetujui Owner melalui balasan `ok jalankan` (`2026-12-17`) untuk build `P9` dan disetujui ulang (`ok jalankan`, `2026-12-17`) untuk rebase baseline ke `origin/main` @ `07dfd8b2` pasca `PR #207`/`#208`.
- **Approval Window / high-risk decisions:** Baseline `origin/main` @ `07dfd8b2cf87341c721ca09b9b466a3d3fe39079` (rebased dari `a8449844` atas persetujuan Owner), pembersihan worktree & branch merged `.worktrees/wt-mcp-p8b-qa-write` / `feat/mcp-p8b-qa-write`, scope terbatas pada `@qlick/contracts`, `apps/api/src/modules/mcp/**`, `docs/**`, `quality/manifests/**`, dan `TODO.md` (`0` migrasi DB, `0` UI `apps/web`, PR Tier 2 tanpa menyentuh `main` atau label `owner-approved`).
- **Agent capability and access:** Mampu membaca seluruh SSoT, mengedit contracts/MCP server/tests/docs pada worktree `.worktrees/wt-mcp-p9-prompts`, menjalankan build, typecheck, suite unit/contracts, Vitest web, suite penuh `apps/api` di PostgreSQL lokal disposable ber-migrasi kanonikal, serta pemeriksaan tata kelola & kualitas; E4 client UAT di Claude/Codex/Antigravity/Tier B pada Production tetap memerlukan sesi client nyata Owner.
- **AC-to-evidence matrix:**

| Acceptance Criterion  | Required / achieved evidence level (E0–E4) | Primary evidence and environment                                                                                                              | Verification status                       |
| --------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `AC-4.1` (`setup.md`) | E1 + E4 / E1 + E2 (E4 pending Owner)       | Pembaruan [setup.md](../features/QLICKHUB-PRODUCT-MCP/setup.md) (`v1`–`v3`, jumlah tool akurat, `K8`, catatan stateless) & `docs:check`       | Accepted for docs; E4 client UAT pending  |
| `AC-9.1` & `AC-9.2`   | E2 + E3 / E2 + E3 (E4 client pending)      | `mcpPrompts.test.ts`, `mcpP9PromptsUnit.test.ts`, & PostgreSQL `mcpP9PromptsPostgresIntegration.test.ts` (`K4`, role live, arsip, `support`)  | Accepted for E2+E3 (`listChanged: false`) |
| `K8 = A`              | E2 + E3 / E2 + E3                          | `listPrompts`/`getPrompt` across `2025` legacy & `2026-07-28`, tautan SSoT, `UNTRUSTED DATA` fencing, `InvalidParams`, & `0` mutasi domain DB | Accepted for E2+E3; E4 client UAT pending |

- **Evidence outcomes:** Seluruh rangkaian uji (`build`, `@qlick/contracts`, `quality:test`, `migrations:prod:check`, `apps/web`, suite integrasi PostgreSQL penuh `apps/api` pada `--test-concurrency=1`, `db:verify:clean-migrations`, `validate`, `quality:check`, dan `sdlc:check`) dijalankan ulang pada worktree `.worktrees/wt-mcp-p9-prompts` dengan seluruh assertion lulus (rincian pada bagian Validation di bawah).
- **Change Impact Map:** `Cross-boundary change (contracts + MCP server + docs)` — menambah [mcpPrompts.ts](../../packages/contracts/src/mcpPrompts.ts) & [mcpPrompts.test.ts](../../packages/contracts/src/mcpPrompts.test.ts) + test runner entry di [packages/contracts/package.json](../../packages/contracts/package.json), menambah [mcpPromptRegistrations.ts](../../apps/api/src/modules/mcp/mcpPromptRegistrations.ts), memperbarui [mcpServerFactory.ts](../../apps/api/src/modules/mcp/mcpServerFactory.ts), menambah test E2/E3 `P9`, serta memperbarui dokumen Feature/Setup/TODO/manifest kualitas; REST API, migrasi DB, dan UI `apps/web` tidak berubah.
- **Decision Snapshot:** Memilih **Opsi 1** untuk `K8 = A` terfilter `K4` (`4` prompt sesuai role aktif non-arsip) + deklarasi eksplisit stateless HTTP (`tools.listChanged: false`, `prompts.listChanged: false`) daripada membuka prompt ke seluruh role atau mengubah transport serverless Vercel ke stateful SSE. Rollback cukup revert PR Tier 2 (`0` migrasi DB).
- **Agent handoff and independent verification:** Baseline `07dfd8b2`; diverifikasi oleh test suite lokal deterministik & pemeriksaan kualitas/SDLC, siap ditinjau `CI / verify` + Owner (`owner-approved`) di GitHub PR Tier 2.
- **Quality review:**
  - _Reuse/DRY:_ Memakai ulang `deriveMcpRoleCapabilities`, `McpRoleCapabilities`, shared prompt builder (`buildPromptText`, `PROMPT_CONFIRMATION_AND_K6_GUARDRAIL`, `formatPromptContextBlock`), dan Zod strict schemas.
  - _Duplicate/overlap:_ Tidak menduplikasi aturan SSoT ke dalam teks prompt (`K8 = A`), cukup menautkan jalur SSoT & `roles/*.md`.
  - _Obsolete/unused code & documentation:_ Selaras dengan `P8b` di `main` (`PR #206` / `a8449844`), menghapus label usang `setup.md` yang sebelumnya masih berjudul `v1 Planner`.
  - _Boundary & best practice:_ Argumen kosong/whitespace pada prompt opsional dinormalisasi aman ke `undefined`, sementara UUID tidak valid atau properti ekstra ditolak `InvalidParams` (`-32602`), dan argumen prompt dibingkai sebagai `UNTRUSTED DATA`.
- **Cross-layer quality gates:** UI tidak berubah (`0` file `apps/web`). Database tidak menambah tabel/migrasi/query baru (`npm run migrations:prod:check` diverifikasi).

## Source of truth and impact

- **Applicable SSoT:** [docs/0_PRODUCT_KNOWLEDGE_MAP.md](../../docs/0_PRODUCT_KNOWLEDGE_MAP.md), [docs/1_ARCHITECTURE.md](../../docs/1_ARCHITECTURE.md), [docs/2_WORKFLOW_AND_ROLES.md](../../docs/2_WORKFLOW_AND_ROLES.md), [docs/4_AGENT_DEV_GUIDELINES.md](../../docs/4_AGENT_DEV_GUIDELINES.md), dan folder Feature [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md).
- **Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-038`, `ADR-041`, `ADR-043`, `ADR-048`, `ADR-051`, `ADR-052`, `AI-001`, `AI-013`, `AI-020`, `CONTRACT-001`, `DOC-005`, `DOC-006`, `TEST-001`.
- **Data/interface impact:** Kompatibel — menambah kontrak katalog & argumen prompt di [mcpPrompts.ts](../../packages/contracts/src/mcpPrompts.ts), endpoint protokol standar `prompts/list` dan `prompts/get` pada `/mcp`, serta deklarasi kapabilitas `tools.listChanged: false` & `prompts.listChanged: false`.
- **Authorization impact:** `prompts/list` disaring `K4` (`deriveMcpRoleCapabilities`); akun `support`-only atau Workspace terarsip menerima `prompts: []` dan penolakan `InvalidParams` saat `prompts/get` untuk prompt role lain; tidak ada perubahan RBAC maupun tool `K6`.
- **Migration risk:** None (`0` migrasi baru; Production tetap di `20261215000108-create-mcp-oauth-store.cjs`).

## Changed files

- `packages/contracts/src/mcpPrompts.ts`, `packages/contracts/src/index.ts`, `packages/contracts/src/mcpPrompts.test.ts`, & `packages/contracts/package.json` — kontrak katalog 4 prompt `K8`, peta `K4` `MCP_PROMPT_VISIBILITY`, skema argumen opsional ketat, serta unit test.
- `apps/api/src/modules/mcp/mcpPromptRegistrations.ts` & `apps/api/src/modules/mcp/mcpServerFactory.ts` — registrasi 4 MCP prompts `K8` terfilter `K4` dengan tautan SSoT & pagar `UNTRUSTED DATA` serta kapabilitas jujur stateless `listChanged: false`.
- `apps/api/src/modules/mcp/__tests__/mcpP9PromptsUnit.test.ts` & `apps/api/src/modules/mcp/__tests__/mcpP9PromptsPostgresIntegration.test.ts` — uji E2 no-DB & E3 PostgreSQL disposable (`2025` legacy + `2026-07-28`, perubahan role live, Workspace arsip, `support`-only, argumen invalid, `0` mutasi domain DB).
- `docs/features/QLICKHUB-PRODUCT-MCP/{README.md,authorization.md,breakdown.md,contracts.md,setup.md,testing.md,phases/PHASE-09.md}` — pembaruan dokumentasi operasional `v1`–`v3`, stateless `listChanged`, ceklis E4 nyata, & fase Build `P9`.
- `quality/manifests/QLICKHUB-PRODUCT-MCP-P9.json`, `docs/reports/QLICKHUB_MCP_P9_PROMPTS_2026-12-17.md`, & `TODO.md` — manifest kualitas, laporan verifikasi, dan status `QLICKHUB-PRODUCT-MCP`.

## Validation

Seluruh pemeriksaan dijalankan ulang pasca-rebase pada worktree `.worktrees/wt-mcp-p9-prompts` (`feat/mcp-p9-prompts`, baseline `origin/main` @ `07dfd8b2`, `0` migrasi baru):

- `npm run build` — lulus (`@qlick/contracts`, `@qlick/api`, `@qlick/web`).
- `npm --prefix packages/contracts run test` — **`127 passed, 0 failed, 0 skipped`** (`32 suites`, termasuk `mcpPrompts.test.ts`).
- `npm run quality:test` — **`19 passed, 0 failed, 0 skipped`**.
- `npm run migrations:prod:check` — **`Production is up to date (20261215000108-create-mcp-oauth-store.cjs).`**
- `npm --prefix apps/web run test` — **`Test Files 184 passed (184)`**, **`Tests 1064 passed (1064)`**.
- `NODE_ENV=test npm --prefix apps/api run db:migrate:test` & `node --test --test-concurrency=1` pada seluruh suite `apps/api` terhadap PostgreSQL lokal disposable bersih (`qa_management_test_p9_rebased_*`) — **`877 passed, 0 failed, 0 skipped`** (`187 suites`, termasuk `mcpP9PromptsUnit.test.ts`, `mcpP9PromptsPostgresIntegration.test.ts`, dan `mcpP1bToolsPostgresIntegration.test.ts`).
- `NODE_ENV=test npm --prefix apps/api run db:verify:clean-migrations` — **`Clean migration verified on disposable database qa_management_phase0_verify_98625.`**
- `npm run validate` — lulus:
  - `docs:check`: `12/12` (`Documentation governance passed.`)
  - `docsys:test`: `25 passed, 0 failed, 4 skipped` (`browser unavailable`)
  - `docs:completeness`: `68` gap (`DS-R01=59`, `DS-R03=9`); `68 sudah di baseline, 0 baru, 2 sudah beres`
  - `env:examples:test` (`5/5`), `env:examples:check`, `sdlc:test` (`10/10`), `migrations:prod:test` (`5/5`), `agent:policy:test` (`22/22`), `tier:test` (`5/5`), `theme:check`, `lint` (`0` errors, `15` warning pra-eksisting di `apps/web`), & `typecheck` — lulus.
- `npm run quality:check -- --base origin/main`, `npm run sdlc:check -- --base origin/main`, & `node scripts/checkTier.mjs --base origin/main` — diverifikasi kembali pada commit final pasca-rebase sebelum push (`Tier 2`, cakupan `18` berkas).

## Risks or follow-up

- E4 UAT client Tier A nyata di Production (`Antigravity`, `Claude Web/Desktop/CLI`, `Codex`) untuk katalog `v2`+`v3`, pemuatan prompt `K8`, uji prompt injection nyata di percakapan, serta pencatatan Tier B (`OpenCode`, `Gemini CLI`) menjadi tindak lanjut bersama Owner untuk menutup gerbang `G5`/`G6`.

## Human decision summary

Slice `P9` menyelesaikan seluruh komponen implementasi kode & panduan operasional `QLICKHUB-PRODUCT-MCP` dengan `0` migrasi database dan `0` perubahan UI. Merge PR Tier 2 memerlukan review Owner + label `owner-approved`, dilanjutkan eksekusi UAT E4 nyata setelah deployment Production agar `QLICKHUB-PRODUCT-MCP` dapat ditutup ke `Done`.

## TODO update

- `QLICKHUB-PRODUCT-MCP` → `In progress` (Seluruh slice implementasi `P1a`–`P8b` di `main` dan `P9` teruji E2/E3 di `feat/mcp-p9-prompts`; tersisa merge PR Tier 2 `P9` & UAT client E4 nyata untuk penutupan G5/G6).
