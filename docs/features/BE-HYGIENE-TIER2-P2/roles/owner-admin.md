# BE-HYGIENE-TIER2-P2 — Owner / Admin Path

**Applicable Policy IDs:** DOC-005, AI-020, AUTH-018

## Inputs and preconditions

- PR 2 (`BE-HYGIENE-TIER2-P2`) mengubah berkas di jalur Tier 2 (`policies/**`, `modules/auth/**`, `modules/mcp/**`, `http/middleware/**`, `app.ts`).
- Otorisasi workspace/role tetap diatur secara kanonis di [Architecture](../../../1_ARCHITECTURE.md) dan tidak berubah oleh refactor ini.

## Permitted actions and decisions

- Owner meninjau diff Tier 2 pada PR dan memverifikasi bahwa konsolidasi `ADMIN_ROLES` mempertahankan himpunan peran `['owner', 'admin']` secara persis serta bukti CI lengkap telah lulus.
- Owner (dan hanya Owner) memberikan label `owner-approved` sebelum auto-merge squash ke `main` berjalan (`AI-020`).

## Outputs and handoff

- Label `owner-approved` di PR mengizinkan merge PR Tier 2 secara otomatis setelah seluruh required checks CI hijau.
