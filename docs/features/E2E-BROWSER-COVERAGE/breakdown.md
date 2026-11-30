# E2E-BROWSER-COVERAGE — Tahap 3: Breakdown

**Status:** Disetujui
**Gerbang:** G3 — Owner, 2026-11-19
**PRD:** [product.md](product.md)
**Applicable Policy IDs:** AI-002, AI-009, AI-014, SDLC-001, TEST-001

## 1. Peta phase

| Phase | Slice browser                                      | AC      | WRA  | Dependensi | Status    |
| ----- | -------------------------------------------------- | ------- | ---- | ---------- | --------- |
| P1    | Auth, onboarding, Workspace                        | AC1–AC4 | 8/16 | —          | Berjalan  |
| P2    | Task Hub dan folder                                | AC1–AC4 | 8/16 | P1         | Berjalan  |
| P3    | Feature, Requirement, queue, Subtask               | AC1–AC4 | 8/16 | P2         | Gap audit |
| P4    | Test Case, Result, Bug, release                    | AC1–AC4 | 8/16 | P3         | Gap audit |
| P5    | Laporan Saya, Leader Hub, diskusi/media/notifikasi | AC1–AC4 | 8/16 | P4         | Berjalan  |
| P6    | AI/eksternal dan matriks UI/UX                     | AC1–AC4 | 8/16 | P5         | Gap audit |

WRA saat persetujuan: requirement 1 (katalog luas), lapisan 0, data 0, authorization 1 (uji batas tambahan), contract 0, ketersinggungan 2, validasi 2, eksternal 2 = **8/16**. Status `Ready after split`; enam slice membatasi scope. Bukti runtime Agy kini ada untuk slice baru, sedangkan 64 ID dan G5 masih terbuka.

## 2. Task per phase

Tiap phase hanya QA test authoring; BE dan FE aplikasi N/A karena tidak ada perubahan produk. File: `apps/web/e2e/specs/`, `apps/web/e2e/support/`; bukti: Playwright list, runtime PostgreSQL disposable, trace dan screenshot. P1, P2, P5 punya kandidat baru; P3/P4 memetakan spec lama dan gap; P6 terutama UAT eksternal.

## 3. Risiko lintas phase

Selector atau response kontrak yang berbeda dari inspeksi E1 dapat menggagalkan runtime; jangan ubah ekspektasi tanpa memeriksa policy dan bukti aplikasi. Database test selalu disposable dan di-drop runner.

## 4. Stop condition

Perubahan produk/RBAC/skema/dependency, penggunaan Production, path di luar window, atau evidence yang tidak tersedia memerlukan keputusan baru. Approval Window: baseline `e9fe34c1e3780c618ace8450df0be77e4abdf59e`, scope spec/support + folder Feature ini + satu report + satu TODO entry; kedaluwarsa 2026-12-03 23:59 WIB. Owner secara terpisah menyetujui satu baris `docs/features/FEATURE_CATALOG.md`.
