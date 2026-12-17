# QLICKHUB-PRODUCT-MCP — Build Phase P9 (`MCP Prompts` `K8` & Panduan `v1`–`v3`)

**Status:** Disetujui
**Baseline:** `origin/main` @ `07dfd8b2` (pasca `PR #206` / `P8b` & `PR #207`/`#208`)
**Worktree & Branch:** `.worktrees/wt-mcp-p9-prompts` · `feat/mcp-p9-prompts`
**WRA:** 4/16 (`Ready` untuk E2 + E3 — `4` MCP prompts terfilter `K4`, `0` migrasi DB, `0` perubahan UI; E4 client UAT di Production tetap di fase G5/G6 bersama Owner)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-038`, `ADR-041`, `ADR-043`, `ADR-048`, `ADR-051`, `ADR-052`, `AI-001`, `AI-013`, `AI-020`, `CONTRACT-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P9

- **Persetujuan Owner:** `ok jalankan` (2026-12-17) terhadap rencana, WRA (`4/16`), Decision Snapshot (Opsi 1 untuk `K8 = A` terfilter `K4` & batas stateless `tools.listChanged = false`), & Approval Window slice `P9` (`QLICKHUB-PRODUCT-MCP-P9`), beserta pembersihan worktree merged `.worktrees/wt-mcp-p8b-qa-write` dan persetujuan rebase baseline ke `origin/main` @ `07dfd8b2`.
- **Ruang lingkup:**
  1. Kontrak katalog prompt & argumen opsional ketat di [mcpPrompts.ts](../../../../packages/contracts/src/mcpPrompts.ts) (`MCP_PROMPT_VISIBILITY`, `deriveVisibleMcpPromptNames`) + unit test [mcpPrompts.test.ts](../../../../packages/contracts/src/mcpPrompts.test.ts).
  2. Registrasi `4` MCP prompts `K8 = A` di [mcpPromptRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpPromptRegistrations.ts) dan pengikatan di [mcpServerFactory.ts](../../../../apps/api/src/modules/mcp/mcpServerFactory.ts) (`capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }`) agar prinsipal `support`-only atau Workspace arsip menerima `prompts: []` bersih tanpa `-32601`.
  3. Unit test no-DB [mcpP9PromptsUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP9PromptsUnit.test.ts) & integration test PostgreSQL E3 [mcpP9PromptsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP9PromptsPostgresIntegration.test.ts) across `legacy` (`2025`) dan `2026-07-28`.
  4. Pembaruan dokumentasi operasional & SDLC: [setup.md](../setup.md) (`v1`–`v3` semua role + prompts `K8` + reconnect/stateless note), [contracts.md](../contracts.md), [authorization.md](../authorization.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [README.md](../README.md), [TODO.md](../../../../TODO.md), serta laporan verifikasi dan manifest kualitas `P9`.
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), perubahan UI `apps/web` (`0` file), transport SSE stateful / push notification lintas instance Vercel, tool terlarang `K6`, perubahan env Production, atau pemasangan label `owner-approved`.

## Keputusan Teknis P9

- **4 Prompt `K8 = A` terfilter `K4`:** `planner_grooming` (`isPlanner`), `developer_subtask` (`isDeveloper`), `qa_verification` (`isQa`), dan `leader_overview` (`isLeader`), masing-masing menautkan SSoT (`docs/0_PRODUCT_KNOWLEDGE_MAP.md`, `docs/1_ARCHITECTURE.md`, `docs/2_WORKFLOW_AND_ROLES.md`, `roles/*.md`) tanpa menyalin prose kebijakan, memagari argumen/record sebagai `UNTRUSTED DATA`, serta menegaskan konfirmasi eksplisit `K3 = a` dan larangan `K6`.
- **Transparansi stateless HTTP (`responseMode: 'json'`):** `McpServer` mendeklarasikan `tools.listChanged: false` dan `prompts.listChanged: false` secara jujur sesuai arsitektur serverless `ADR-051` (`mcpRoutes.ts`). Perubahan role PostgreSQL berlaku langsung pada setiap call dan ter-reflect di `tools/list` / `prompts/list` saat client reconnect/refresh.

## Verifikasi Slice P9

Bukti verifikasi penuh tercatat pada [laporan P9](../../../reports/QLICKHUB_MCP_P9_PROMPTS_2026-12-17.md).

- PR **Tier 2** (`packages/contracts/package.json`, `apps/api/src/modules/mcp/**`, `quality/**`).
