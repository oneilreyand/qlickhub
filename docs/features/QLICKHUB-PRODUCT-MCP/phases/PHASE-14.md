# QLICKHUB-PRODUCT-MCP — Build Phase P14 (`S5`: QA Test Management Lanjutan)

**Status:** Disetujui
**Baseline:** `origin/main` @ `287f803c` (pasca `P13b` `PR #258`)
**Worktree & Branch:** `.worktrees/wt-mcp-p14-qa-advanced` · `feat/mcp-p14-qa-advanced`
**WRA:** 5/16 (`Ready` untuk E2 + E3 — `4` tool read-only & `1` tool write terfilter `K4` khusus `qa`, `0` migrasi DB, `0` perubahan UI `apps/web`)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `ADR-043`, `ADR-052`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P14

- **Persetujuan Owner:** `ok jalankan` (`2026-12-19`) terhadap rencana Wave 2 Slice `P14` (`S5`: WRA `5/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`, PR Tier 2 terpisah setelah `PR #258` merged).
- **Ruang lingkup (`4` tool read-only `readOnlyHint: true` + `1` tool write `readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: false`, seluruhnya khusus role `qa`):**
  1. Kontrak ketat `@qlick/contracts`: [mcpRead.ts](../../../../packages/contracts/src/mcpRead.ts) & [mcpRead.test.ts](../../../../packages/contracts/src/mcpRead.test.ts) (`McpListQaTestCycles*`, `McpGetTestCaseVersionAc*`, `McpGetTestCaseActivity*`, `McpValidateTestScope*`), serta [mcpWrite.ts](../../../../packages/contracts/src/mcpWrite.ts) & [mcpWrite.test.ts](../../../../packages/contracts/src/mcpWrite.test.ts) (`McpUpdateTestCaseVersionAcInputSchema` ketat hingga item array `mappings[]`, `McpUpdateTestCaseVersionAcResultSchema`, `MCP_P14_TOOL_VISIBILITY` `c => c.isQa`, dan total `57` aturan pada `MCP_WRITE_TOOL_VISIBILITY`).
  2. Propagasi `options.auditMetadata` atomik pada `testManagementService.replaceTestCaseVersionAcceptanceCriteria` di [testManagementService.ts](../../../../apps/api/src/modules/testManagement/testManagementService.ts) ke kolom `TestCaseActivityModel.metadata` (`test_case_ac_mapped` / `test_case_ac_excluded`).
  3. Registrasi `4` tool read-only `qa`-only dalam `QA_READ_TOOLS` di [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts) & [mcpReadToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts): `list_qa_test_cycles` (`assertTaskReadable` `ADR-043`), `get_test_case_version_ac`, `get_test_case_activity`, dan `validate_test_scope` (`0` mutasi DB, tetap menegakkan `membership.role === 'qa'`).
  4. Registrasi `1` tool write `qa`-only di [mcpWriteService.ts](../../../../apps/api/src/modules/mcp/mcpWriteService.ts) & [mcpWriteToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts): `update_test_case_version_ac` (`assertWorkspaceActive`, `assertCanCreateTestCase`, draft-only `409 CONFLICT:`, kewajiban `confirmation` dalam deskripsi, bebas field `AI-021`).
  5. Unit & PostgreSQL integration tests: [mcpP14Unit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP14Unit.test.ts), [mcpP14QaAdvancedPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP14QaAdvancedPostgresIntegration.test.ts), serta pembaruan role count QA (`73` -> `78`) pada [mcpP11BugReadWritePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP11BugReadWritePostgresIntegration.test.ts), [mcpP12TaskReadinessPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP12TaskReadinessPostgresIntegration.test.ts), [mcpP13aSpecsReqPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP13aSpecsReqPostgresIntegration.test.ts), dan [mcpP13bBriefDocsTracePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP13bBriefDocsTracePostgresIntegration.test.ts).
  6. Dokumentasi operasional & SDLC: [setup.md](../setup.md), [contracts.md](../contracts.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [README.md](../README.md), [TODO.md](../../../../TODO.md), laporan verifikasi, dan manifest kualitas `QLICKHUB-PRODUCT-MCP-P14`.
- **Di luar ruang lingkup:** `deleteTestCase` (`K6`), import Sheet/CSV test case, `qrisSandbox`, migrasi DB (`0` migrasi), `apps/web` (`0` file), serta label `owner-approved`.

## Keputusan Teknis P14

- **Keempat tool baca & `validate_test_scope` terbatas `qa`-only:** Mengikuti `validateTestCaseScope` pada `testManagementService.ts` (yang memanggil `assertCanCreateTestCase` khusus `qa`) serta katalog `breakdown.md`, keempat tool read-only (`list_qa_test_cycles`, `get_test_case_version_ac`, `get_test_case_activity`, `validate_test_scope`) didaftarkan di `QA_READ_TOOLS` dan dijaga `membership.role !== 'qa'` `FORBIDDEN:` di handler MCP. Karena `validate_test_scope` murni dry-run tanpa mutasi DB, `readOnlyHint: true` aman dipakai.
- **Ketat sampai elemen array `mappings[]` pada `update_test_case_version_ac`:** Item objek di `mappings` wajib `.strict()` sehingga field ekstra atau `AI-021` di dalam elemen ditolak `BAD_REQUEST:` sebelum menyentuh database.

## Verifikasi Slice P14

Bukti verifikasi penuh tercatat pada [laporan P14](../../../reports/QLICKHUB_MCP_P14_QA_ADVANCED_2026-12-19.md).

- PR **Tier 2** (`packages/contracts/src/**`, `apps/api/src/modules/{mcp,testManagement}/**`, `quality/**`).
