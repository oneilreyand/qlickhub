# BE-HYGIENE-TIER2 — Product & Acceptance Criteria

**Status:** Disetujui
**Applicable Policy IDs:** SDLC-001, DOC-005, TEST-001

## Ringkasan

Refactor internal lanjutan pada jalur Tier 2 backend tanpa mengubah perilaku pengguna, endpoint, kontrak API, skema database, maupun aturan otorisasi.

## Acceptance Criteria

- **AC-1.1:** Tidak ada perubahan perilaku pada RBAC, middleware, MCP, atau respons error (status HTTP, `title`, `detail`, `code` tetap identik).
- **AC-1.2:** Export mati `requireWorkspaceAdmin`, literal `['owner', 'admin', 'po']` di luar `policies/shared.ts`, duplikasi `validateWorkspaceId`, duplikasi cek 9 planning field di `taskPolicy.ts`, duplikasi `UUID_PROP` dan `guardEnabled` di MCP, pemakaian produksi alias `formatProblemDetails`, serta export internal-only yang tersisa telah dibersihkan (alias `formatProblemDetails` dipertahankan sebagai compat alias yang diuji `problemDetails.test.ts` tanpa menghapus test).
- **AC-1.3:** `npm run validate`, `npm --prefix apps/api run build`, `npm run sdlc:check -- --base origin/main`, dan suite test unit/integrasi backend lulus tanpa melemahkan atau menghapus test.

## User Flow & UI States

Tidak berlaku: refactor ini hanya menyentuh kode internal backend (`apps/api/src/`).
