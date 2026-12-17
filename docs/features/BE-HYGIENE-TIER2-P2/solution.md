# BE-HYGIENE-TIER2-P2 — Tahap 1: Opsi Solusi (Decision Snapshot)

**Status:** Disetujui
**Gerbang:** G1 — disetujui oleh Owner (`oneilreyand`) pada 2026-12-17
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu — refactor internal; tetap mengikuti [ADR-028](../../adr/ADR-028-TIERED-AUTO-MERGE.md) (`AI-020`) untuk PR Tier 2
**Applicable Policy IDs:** AI-006, AI-020, SDLC-001

## 1. Kondisi sekarang

- `apps/api/src/policies/shared.ts` telah menjadi sumber kanonis `PLANNER_ROLES` dan `isPlanner()`, namun belum mengekspor `ADMIN_ROLES` (`['owner', 'admin']`).
- Sebanyak 34 lokasi di `policies/`, `modules/`, dan routes menulis ulang `['owner', 'admin']` secara langsung.
- `apps/api/src/http/problemDetails.ts` masih mengekspor alias kompatibilitas `formatProblemDetails` yang hanya direferensikan oleh `apps/api/src/http/__tests__/problemDetails.test.ts`.
- File `notificationRoutes.ts`, `taskAcceptanceCheckService.ts`, `leaderService.ts`, `memberAccess.ts`, `memberExpiry.ts`, `workspaceMembership.ts`, `featureReadinessService.ts`, `auth/sessionManager.ts`, `http/middleware/rateLimit.ts`, `mcp/mcpAuthServer.ts`, dan `app.ts` masih memiliki `any` / `as unknown as` / konversi `.toISOString()`.

## 2. Opsi

|                              | Opsi A: hanya sentuh Tier 1 (tinggalkan Tier 2)               | Opsi B: PR 2 khusus Tier 2 + ADMIN_ROLES + file tumpang tindih                 | Opsi 0: tidak dikerjakan  |
| ---------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------- |
| Ringkasan                    | Melewatkan `policies/`, `auth/`, `mcp/`, `rateLimit`, `app`   | Konsolidasi menyeluruh di branch Tier 2 terpisah dengan `owner-approved`       | Biarkan seperti sekarang  |
| Pro                          | Tidak butuh label `owner-approved`                            | Menutup 100% temuan DRY role & sisa `any`/alias secara aman dengan SDLC Tier 2 | Tidak ada perubahan kode  |
| Kontra                       | Menyisakan 34 literal role duplikat dan `any` di jalur kritis | Membutuhkan review & label `owner-approved` dari Owner                         | Utang teknis tetap ada    |
| Lapisan terdampak (FE/BE/DB) | BE saja                                                       | BE + SDLC docs                                                                 | —                         |
| Data / migrasi               | Tidak ada                                                     | Tidak ada                                                                      | —                         |
| Authorization                | Tidak menyentuh `policies/`                                   | Konsolidasi konstanta/helper `ADMIN_ROLES` tanpa ubah aturan izin              | —                         |
| Shared contract              | Tidak ada                                                     | Tidak ada                                                                      | —                         |
| Estimasi WRA                 | 4/16                                                          | 5/16                                                                           | —                         |
| Risiko & rollback            | Risiko kecil tetapi masalah utama tidak selesai               | Rendah — git revert 1 PR tanpa efek migrasi DB                                 | Utang duplikasi berlanjut |

## 3. Rekomendasi

Dipilih **Opsi B** sesuai arahan Owner ("opsi b" / "lanjut"): memisahkan PR 1 Tier 1 (`BE-DRY-CLEANUP-2`, PR #230) dan menjalankan konsolidasi `ADMIN_ROLES`, jalur Tier 2, 6 file Tier 1 terkait, serta pemensiunan `formatProblemDetails` pada PR 2 (`BE-HYGIENE-TIER2-P2`) yang dilindungi gerbang `owner-approved`.

## 4. Dampak policy

- [x] Tidak mengubah policy → tidak perlu ADR
- [ ] Mengubah policy → ADR dibuat sebelum tahap 2

## 5. Keputusan

**Dipilih:** Opsi B — oleh Owner (`oneilreyand`), 2026-12-17, pesan user "opsi b" / "lanjut"
**Ditolak:** Opsi A (tidak menyelesaikan duplikasi literal admin di `policies/`, `auth/`, `mcp/`) dan Opsi 0 (menunda kebersihan codebase tanpa manfaat)
