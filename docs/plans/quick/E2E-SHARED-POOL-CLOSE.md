# QUICK — E2E-SHARED-POOL-CLOSE Spec E2E tidak menutup pool Sequelize bersama di tengah worker

**Status:** Selesai
**WRA:** 1/16 — satu file spec E2E (1); tanpa kode produk, API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: suite browser E2E penuh di `main` (`3b33e14d`, PostgreSQL 16 sekali pakai, desktop + iPhone 13) — 107 lulus, 2 gagal, 1 skip. Yang gagal `qa-run-conflict-message.spec.ts` di kedua project dengan `ConnectionManager.getConnection was called after the connection manager was closed!` di `support/qaPageWorkSeed.ts:124`.
- Bukti: spec itu lulus 2/2 bila dijalankan sendiri. `playwright.config.ts` memakai `workers: 1`, jadi semua file berbagi satu worker dan satu pool Sequelize; `qa-role-isolation.spec.ts` (file tepat sebelumnya) memanggil `sequelize.close()` di `test.afterAll`.
- Penyebab: pool ditutup di tengah worker. Spec lain yang pernah kena (`subtask-assignee-sync`, `subtask-feature-schedule`, `user-tickets`) sudah memakai fixture worker-scoped yang menutup pool saat worker selesai.

## Perubahan

- File/path: `apps/web/e2e/specs/qa-role-isolation.spec.ts`; kartu ini.
- Isi: hapus `test.afterAll(sequelize.close)` dan ganti dengan komentar alasan; penutupan pool tetap oleh fixture worker-scoped yang ada.
- Bukan scope: kode produk, seed, konfigurasi Playwright.

Policy: `TEST-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                       | Bukti (E-level) | Perintah / observasi                                 |
| ------------------------------------------------------------------------ | --------------- | ---------------------------------------------------- |
| AC-1: suite browser E2E penuh lulus tanpa kegagalan karena pool tertutup | E3              | `npm --prefix apps/web run test:e2e` (PostgreSQL 16) |
| AC-2: `qa-role-isolation` tetap lulus                                    | E3              | run yang sama                                        |

## Approval Window

- Task / baseline: E2E-BROWSER-COVERAGE (triase kegagalan) @ 3b33e14d
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah kode produk atau konfigurasi Playwright.

**Disetujui:** Owner melalui chat, 2026-12-16 — "bisa kita kerjakan semua", urutan "Bersih-bersih dulu" (rapikan TODO, triase E2E); PR menunggu merge Owner.

## Hasil

- Sebelum: `npm --prefix apps/web run test:e2e` di `3b33e14d` — exit 1 — 107 lulus, 2 gagal (`qa-run-conflict-message` desktop + mobile), 1 skip.
- Sesudah: perintah yang sama dengan perubahan ini — exit 0 — 109 lulus, 0 gagal, 1 skip (`e2e-sdlc-flow` mobile, disengaja) dalam 9,3 menit.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
