# SESSION-CHECK-RESILIENCE — Developer Path

**Applicable Policy IDs:** DOC-005, AUTH-001

## Inputs and preconditions

Middleware `authenticate` dipakai semua route kecuali MCP.

## Actions and decisions

Tidak ada aksi baru. Galat dari pemeriksaan sesi sekarang sampai ke penanganan galat umum dan log.

## Outputs and handoff

Kode galat baru `SESSION_EXPIRED`; lihat [contracts](../contracts.md).
