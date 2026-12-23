# SESSION-CHECK-RESILIENCE — Tahap 3: Breakdown (Phase → Task BE · FE · QA)

**Status:** Disetujui
**Gerbang:** G3 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan"); sekaligus Approval Window Phase 1
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** SDLC-001, AUTH-001, UI-001, AI-020

Jalur: **Standar** (WRA 5/16 — API dan web (1), satu kode galat baru (1), semua route terautentikasi
(2), bukti PostgreSQL dan browser (1); tanpa data, migrasi, aturan akses, atau layanan luar (0)).

## 1. Peta phase

| Phase | Tujuan                      | AC                                             | WRA  | Bergantung pada | Status          |
| ----- | --------------------------- | ---------------------------------------------- | ---- | --------------- | --------------- |
| P1    | Pemeriksaan sesi yang jujur | AC-1.1, AC-1.2, AC-2.1, AC-2.2, AC-3.1, AC-3.2 | 5/16 | —               | Kandidat teruji |

## 2. Task per phase

### Phase 1 — Pemeriksaan sesi yang jujur

| Task ID | Layer | Pekerjaan                                           | File/path                                                                                           | AC                     | Bukti selesai                 |
| ------- | ----- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------- |
| P1-BE-1 | BE    | Pisahkan sesi berakhir, ditolak, dan galat database | `apps/api/src/http/middleware/authenticate.ts`, `modules/auth/jwt.ts`                               | AC-1.2, AC-2.1, AC-2.2 | Integration test (E3)         |
| P1-BE-2 | BE    | Perpanjang cookie di `GET /v1/auth/session`         | `apps/api/src/modules/auth/auth.routes.ts`, `sessionManager.ts`                                     | AC-3.1, AC-3.2         | Integration test (E3)         |
| P1-FE-1 | FE    | Layar coba lagi dan alasan di halaman masuk         | `apps/web/src/components/auth/ProtectedRoute.tsx`, `lib/utils/loginPath.ts`, `lib/api/apiClient.ts` | AC-1.1, AC-2.1         | Component test (E2), E2E (E3) |
| P1-QA-1 | QA    | Uji API dan browser                                 | `sessionCheckResilience.test.ts`, `auth-session-check.spec.ts`                                      | semua                  | [testing.md](testing.md)      |

## 3. Stop condition

Berhenti bila perlu mengubah lama sesi, batas sesi, aturan akses, atau alur masuk.
