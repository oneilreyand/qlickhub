# QLICKHUB-PRODUCT-MCP — Build Phase P13b (`S4b`: Product Brief, QA Docs, & Traceability)

**Status:** Disetujui
**Baseline:** `origin/main` @ `5f859012` (pasca `P13a` `PR #256`)
**Worktree & Branch:** `.worktrees/wt-mcp-p13b-docs-trace` · `feat/mcp-p13b-docs-trace`
**WRA:** 6/16 (`Ready` untuk E2 + E3 — `6` tool read-only & `5` tool write terfilter `K4`, `0` migrasi DB, `0` perubahan UI `apps/web`)
**Applicable Policy IDs:** `SDLC-001`, `SDLC-002`, `AUTH-001`, `AUTH-002`, `AUTH-011`, `AUTH-013`, `ADR-043`, `ADR-052`, `ADR-054`, `AI-001`, `AI-013`, `AI-020`, `AI-021`, `CONTRACT-001`, `DATA-001`, `DOC-005`, `DOC-006`, `TEST-001`

## Approval Window P13b

- **Persetujuan Owner:** `ok jalankan` (`2026-12-19`) terhadap rencana Wave 2 Slice `P13b` (**Opsi 1**: mengecualikan 4 generator Gemini `generate_spec_*` sesuai `K11 = Opsi 1`, WRA `6/16` `Ready`, `0` migrasi database, `0` perubahan UI `apps/web`).
- **Ruang lingkup (`6` tool read-only `readOnlyHint: true` + `5` tool write `readOnlyHint: false`, seluruhnya `destructiveHint: false`, `openWorldHint: false`):**
  1. Kontrak ketat `@qlick/contracts`: [mcpRead.ts](../../../../packages/contracts/src/mcpRead.ts) & [mcpRead.test.ts](../../../../packages/contracts/src/mcpRead.test.ts) (`McpGetProductBrief*`, `McpListQaDocuments*`, `McpGetQaDocument*`, `McpGetWorkspaceTraceability*`, `McpGetDeliveryTrace*`, `McpListRequirementTestCases*`), serta [mcpWrite.ts](../../../../packages/contracts/src/mcpWrite.ts) & [mcpWrite.test.ts](../../../../packages/contracts/src/mcpWrite.test.ts) (`5` skema input/result `McpUpdateProductBrief*` s.d. `McpUpdateRequirementTestCase*` dengan `.trim().min(1)`, pengecualian `product_brief` di `create_qa_document`, `MCP_P13B_TOOL_VISIBILITY`, dan gabungan `56` aturan pada `MCP_WRITE_TOOL_VISIBILITY`).
  2. Propagasi `options.auditMetadata` atomik pada `qaDocumentService.upsertProductBrief` di [qaDocumentService.ts](../../../../apps/api/src/modules/qaDocuments/qaDocumentService.ts) (`TaskActivityModel` untuk `product_brief_created`, `product_brief_approved`, `product_brief_version_created`), serta pelebaran parameter `executionDetails?: string | null` di [traceabilityService.ts](../../../../apps/api/src/modules/traceability/traceabilityService.ts) tanpa mengubah perilaku REST.
  3. Registrasi `6` tool read-only Shared non-`support` di [mcpReadService.ts](../../../../apps/api/src/modules/mcp/mcpReadService.ts) & [mcpReadToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpReadToolRegistrations.ts): `get_product_brief` (`assertTaskReadable` `ADR-043` / `AUTH-013`), `list_qa_documents`, `get_qa_document`, `get_workspace_traceability`, `get_delivery_trace` (`assertTaskReadable` `ADR-043` / `AUTH-013`), dan `list_requirement_test_cases` (keempat sisanya dijaga `assertNonSupportWorkspaceMember`).
  4. Registrasi `5` tool write di [mcpWriteService.ts](../../../../apps/api/src/modules/mcp/mcpWriteService.ts) & [mcpWriteToolRegistrations.ts](../../../../apps/api/src/modules/mcp/mcpWriteToolRegistrations.ts) (`assertWorkspaceActive`, kewajiban `confirmation` dalam deskripsi, bebas field `AI-021`): `update_product_brief` (`Planner`), `create_qa_document` (`Owner`/`Admin`/`QA`, bukan PO), `add_qa_document_version` (`Owner`/`Admin`/`QA`, bukan PO), `create_requirement_test_case` (`Planner` + `QA`), dan `update_requirement_test_case` (`Planner` + `QA`).
  5. Unit & PostgreSQL integration tests: [mcpP13bUnit.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP13bUnit.test.ts), [mcpP13bBriefDocsTracePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP13bBriefDocsTracePostgresIntegration.test.ts), serta pembaruan role counts (`90` owner, `77` po, `51` dev, `73` qa, `3` support) pada [mcpP1bToolsPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP1bToolsPostgresIntegration.test.ts), [mcpP11BugReadWritePostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP11BugReadWritePostgresIntegration.test.ts), [mcpP12TaskReadinessPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP12TaskReadinessPostgresIntegration.test.ts), dan [mcpP13aSpecsReqPostgresIntegration.test.ts](../../../../apps/api/src/modules/mcp/__tests__/mcpP13aSpecsReqPostgresIntegration.test.ts).
  6. Dokumentasi operasional & SDLC: [setup.md](../setup.md), [contracts.md](../contracts.md), [breakdown.md](../breakdown.md), [testing.md](../testing.md), [README.md](../README.md), [TODO.md](../../../../TODO.md), laporan verifikasi, dan manifest kualitas `QLICKHUB-PRODUCT-MCP-P13B`.
- **Di luar ruang lingkup:** `4` generator Gemini `generate_spec_*` (`K11 = Opsi 1`), `delete`/`unlink` (`K6`), migrasi DB (`0` migrasi), `apps/web` (`0` file), serta label `owner-approved`.

## Keputusan Teknis P13b

- **Pemisahan `K4` QA Document Write (`Owner`/`Admin`/`QA`) vs Planner+QA Test Case (`Owner`/`Admin`/`PO`/`QA`):** Mengikuti `assertCanCreateQaDocument` pada `qaDocumentPolicy.ts`, PO tidak memiliki izin membuat atau menambah versi QA Document; oleh karena itu `create_qa_document` dan `add_qa_document_version` hanya diekspos pada `c.isLeader || c.isQa`, menjaga konsistensi `tools/list` (`Owner 90`, `PO 77`, `Dev 51`, `QA 73`).
- **Penegakan `AUTH-013` / `ADR-043` pada `get_product_brief` & `get_delivery_trace`:** Kedua endpoint REST memakai middleware `requireTaskReadAccess()`. Handler MCP memanggil `assertTaskReadable` lebih dulu sebelum mendelegasikan ke service domain sehingga Developer yang tidak terkait dengan Feature/Subtask target serta role `support` ditolak `FORBIDDEN:`.

## Verifikasi Slice P13b

Bukti verifikasi penuh tercatat pada [laporan P13b](../../../reports/QLICKHUB_MCP_P13B_BRIEF_DOCS_TRACE_2026-12-19.md).

- PR **Tier 2** (`packages/contracts/src/**`, `apps/api/src/modules/{mcp,qaDocuments,traceability}/**`, `quality/**`).
