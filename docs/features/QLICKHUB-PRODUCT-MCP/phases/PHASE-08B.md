# QLICKHUB-PRODUCT-MCP — Build Phase P8b (`10` Tool Write QA/Bug `v3` & `2` Tool Read Prasyarat)

**Status:** Disetujui
**Baseline:** `origin/main` @ `600809f6` (pasca `PR #203` / `P8a`)
**Worktree & Branch:** `.worktrees/wt-mcp-p8b-qa-write` · `feat/mcp-p8b-qa-write`
**WRA:** 6/16 (`Ready` — Opsi 1 `12` tool QA/Bug lengkap, `0` migrasi DB, `0` perubahan UI)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-041`, `ADR-043`, `ADR-048`, `ADR-049`, `ADR-052`, `AI-001`, `AI-020`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P8b

- **Persetujuan Owner:** `jalankan` (2026-12-16) terhadap rencana, WRA (`6/16`), & Approval Window slice `P8b` (`QLICKHUB-PRODUCT-MCP-P8B`, Opsi 1 direkomendasikan, `0` migrasi database, `0` perubahan UI), beserta pembersihan worktree merged `.worktrees/wt-mcp-p8a-write`.
- **Ruang lingkup (`2` tool read prasyarat `readOnlyHint: true` + `10` tool write `v3` `readOnlyHint: false`, seluruhnya `destructiveHint: false`, `openWorldHint: false`):**
  1. Kontrak Zod prasyarat QA di [mcpRead.ts](../../../../packages/contracts/src/mcpRead.ts) + unit test [mcpRead.test.ts](../../../../packages/contracts/src/mcpRead.test.ts), serta `10` pasangan skema ketat `.strict()` + peta visibilitas `K4` `MCP_P8B_TOOL_VISIBILITY` / `MCP_WRITE_TOOL_VISIBILITY` di [mcpWrite.ts](../../../../packages/contracts/src/mcpWrite.ts) & [mcpWrite.test.ts](../../../../packages/contracts/src/mcpWrite.test.ts).
  2. Propagasi opsional `options?: { auditMetadata?: Record<string, unknown> }` atomik di transaksi SQL service domain existing ([testManagementService.ts](../../../../apps/api/src/modules/testManagement/testManagementService.ts) dan [bugService.ts](../../../../apps/api/src/modules/bugs/bugService.ts)) tanpa mengubah perilaku REST.
  3. Registrasi `2` tool read QA prasyarat di [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts) & [mcpReadToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts) (`capabilities.isQa` + guard `assertTaskReadable` `ADR-043`):
     - `get_task_test_executions`
     - `list_test_case_versions`
  4. Registrasi `10` tool write `P8b` terfilter `K4` di [mcpWriteService.ts](../../../../apps/api/src/modules/mcp/mcpWriteService.ts) & [mcpWriteToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts) dengan guard [mcpGuards.ts](../../../../apps/api/src/modules/mcp/mcpGuards.ts) (`assertWorkspaceActive`) dan audit `{ actorType: 'agent', via: 'mcp', clientId }`:
     - **QA Test Management (`qa`):** `create_qa_test_cycle`, `create_test_case`, `start_test_run`, `record_test_result`, `add_test_evidence_link`, `start_bug_retest_run`, `record_bug_retest`.
     - **Bug Intake (`owner`, `admin`, `qa`, plus `dev` khusus `source: 'dev_finding'` sesuai `BUG-SOURCES` / `ADR-048` / `AUTH-013`):** `create_bug`.
     - **Bug Triage & Reopen (`owner`, `admin`, `qa`):** `triage_bug`, `reopen_bug`.
  5. Unit & PostgreSQL integration tests: [mcpP8bUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP8bUnit.test.ts), [mcpP8bWritePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP8bWritePostgresIntegration.test.ts), serta pembaruan assertion `tools/list` di [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts) (`34` tool `owner`, `22` tool `dev`) & [mcpP7ReadPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP7ReadPostgresIntegration.test.ts).
- **Di luar ruang lingkup:** migrasi DB baru (`0` migrasi), MCP prompts (`P9`), `tools/list_changed` E4 nyata, tool terlarang `K6` (`delete_test_case`, `record_qa_sign_off`, keputusan rilis, governance), perubahan env Production, atau penambahan label `owner-approved`.

## Deviasi atau Catatan Implementasi

- Sesuai kode aktual `origin/main` (`testManagementService.ts`), `createTestRun` mewajibkan `testCycleId` (`in_progress`) dan `testCaseVersionId` (`active`), sementara `get_test_case` dan `list_test_cases` tidak mengembalikan ID revisi dan belum tersedia cara membuat `QaTestCycle` lewat MCP. Oleh karena itu Opsi 1 menambahkan `get_task_test_executions`, `list_test_case_versions`, dan `create_qa_test_cycle` agar alur uji QA dapat dijalankan penuh melalui MCP.
- Sesuai implementasi `BUG-SOURCES` (`ADR-048` / `PR #163` & `#164`) pada `bugPolicy.ts`, Developer sudah berhak mencatat `source: 'dev_finding'` (`needs_triage`) sementara Owner/Admin/QA men-triase melalui `triage_bug`; cakupan ini menggantikan catatan lama `"Butuh backend baru"` untuk `report_own_bug`.
- `start_bug_retest_run` memanggil `bugService.createRetestRun` untuk membuka/menggunakan ulang Run retest kontekstual; penyelesaian Run lewat `record_test_result` otomatis menyegel `BugRetestAttempt` dalam transaksi yang sama, sementara `record_bug_retest` menyediakan pembacaan/penautan idempoten `createRetestAttempt`.

## Review Kualitas (`§2A.H`)

- **Reuse & DRY:** Memakai ulang skema domain `CreateQaTestCycleSchema`, `CreateTestCaseSchema`, `CreateTestRunSchema`, `RecordTestResultSchema`, `AddTestResultEvidenceSupplementInputSchema`, `CreateBugSchema`, `CreateBugRetestRunSchema`, `CreateBugRetestAttemptSchema`, dan `ReopenBugSchema` secara langsung dari `@qlick/contracts`; di server MCP memanggil langsung `testManagementService`, `bugService`, dan guard bersama `mcpGuards.ts`. Tidak ada logika bisnis atau policy paralel.
- **Security & Audit (`ADR-052`):** Seluruh mutasi menulis `{ actorType: 'agent', via: 'mcp', clientId }` di transaksi PostgreSQL yang sama (untuk aktivitas `test_case_activity` dan `bug_activities`); Workspace terarsip ditolak `CONFLICT:`, nonmember/`support` ditolak `FORBIDDEN:` tanpa membocorkan nama Workspace, QA non-assignee dan Dev di luar `AUTH-013` ditolak `FORBIDDEN:`, `ADR-041` dan bukti visual `EvidenceManifest` tetap ditegakkan, serta nol `K6` di `tools/list`.

## Verifikasi Slice P8b

Bukti verifikasi penuh tercatat pada [laporan P8b](../../../reports/QLICKHUB_MCP_P8B_QA_WRITE_2026-12-16.md).

- PR **Tier 2** (`apps/api/src/modules/mcp/**`, `quality/**`).
