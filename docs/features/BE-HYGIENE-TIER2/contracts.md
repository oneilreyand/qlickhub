# BE-HYGIENE-TIER2 — Contracts

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005

Tidak ada perubahan skema `@qlick/contracts`, endpoint REST, maupun tabel database. Respons error tetap mengikuti skema RFC 9457 (`ProblemDetailSchema`) dengan HTTP status, `title`, `detail`, dan `code` yang sama. Field `type` menggunakan URI kanonik RFC 9457 dari `apps/api/src/http/problemDetails.ts`.
