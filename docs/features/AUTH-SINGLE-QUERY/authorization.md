# AUTH-SINGLE-QUERY — Authorization Matrix

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-005

| Action                                                     | Owner / Admin / PO / Dev / QA / Support                                                                          | Tanpa sesi / revoked / expired / deleted / role mismatch                                                         | Backend enforcement and evidence                                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Semua route dengan `authenticate` & `GET /v1/auth/session` | Diizinkan bila `revokedAt IS NULL`, `expiresAt > now`, `users.deleted_at IS NULL`, dan `users.role === jwt.role` | `401` (`SESSION_OVERRIDDEN` bila revoked; `SESSION_EXPIRED` bila kedaluwarsa; `UNAUTHORIZED` untuk kondisi lain) | `sessionManager.isSessionActiveWithUser` + `authenticate.ts` — dibuktikan lewat `authenticateQueryCount.test.ts` |
