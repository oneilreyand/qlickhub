# BE-HYGIENE-TIER2 — Solution

**Status:** Disetujui
**Applicable Policy IDs:** SDLC-001, AI-020, DOC-005

## Opsi yang Dipertimbangkan

| Opsi                                            | Pro                                                                                                        | Kontra                                                                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A. Tidak dikerjakan                             | Tanpa diff Tier 2                                                                                          | Export mati, 47 literal planner role, inline `problem+json`, dan duplikasi MCP/middleware tetap tersisa |
| B. Gabung ke PR Slice 1                         | Satu PR saja                                                                                               | Seluruh PR menjadi Tier 2 dan menahan merge perubahan Tier 1 sampai label `owner-approved`              |
| C. PR Tier 2 terpisah setelah Slice 1 (dipilih) | Slice 1 (Tier 1) dapat auto-merge cepat; diff kebijakan/middleware/MCP terisolasi dan mudah ditinjau Owner | Membutuhkan dua PR dan satu label `owner-approved` pada PR kedua                                        |

## Rekomendasi

**Opsi C** — dijalankan pada branch `refactor/be-hygiene-tier2` dengan daftar path Tier 2 eksplisit. Tidak memerlukan ADR baru karena tidak mengubah kebijakan produk, keamanan, atau RBAC.
