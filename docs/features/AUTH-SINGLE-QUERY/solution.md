# AUTH-SINGLE-QUERY — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner, 2026-12-21 ("ok jalankan")
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — aturan validasi sesi dan peran tidak berubah (`AUTH-001`, `AUTH-005`).

| Opsi                                                                                         | Pro                                                                                                                      | Kontra                                                                               | Keputusan   |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------- |
| A. `LEFT OUTER JOIN "users"` dalam satu query + lampirkan `req.authUser` tanpa kolom rahasia | Turun dari `2 → 1` query (dan `/auth/session` `3 → 1`), tetap _real-time_ cek `revokedAt`/`expiresAt`/`deletedAt`/`role` | Menyentuh path Tier 2 (`authenticate.ts`, `modules/auth/**`)                         | **Dipilih** |
| B. Cache sesi in-memory TTL                                                                  | Mengurangi query di instance hangat                                                                                      | Tidak efektif lintas instance serverless & menunda efek pencabutan sesi (`AUTH-005`) | Ditolak     |
| C. Tidak dikerjakan                                                                          | Tanpa PR Tier 2                                                                                                          | Round-trip DB berlebih di setiap request auth                                        | Ditolak     |
