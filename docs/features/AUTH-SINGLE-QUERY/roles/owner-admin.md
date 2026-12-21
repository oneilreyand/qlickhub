# AUTH-SINGLE-QUERY — Owner / Admin Path

**Applicable Policy IDs:** DOC-005, AUTH-001, AI-020

## Inputs and preconditions

PR menyentuh `apps/api/src/http/middleware/authenticate.ts` dan `apps/api/src/modules/auth/**` (**Tier 2**).

## Actions and handoff

Owner meninjau diff keamanan (tanpa cache stale dan tanpa kebocoran kolom rahasia) lalu memasang label `owner-approved` sebelum auto-merge berjalan.
