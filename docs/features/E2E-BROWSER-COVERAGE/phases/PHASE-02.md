# E2E-BROWSER-COVERAGE — Tahap 4: Build Phase 02 (Batch 1: `C08`, `C09`, `C10`, `D02`)

**Status:** Draft

## 1. Approval Window

Owner menyetujui kelanjutan `E2E-BROWSER-COVERAGE` Batch 1 pada 2026-12-18 (`ok jalankan`) di atas baseline `origin/main` setelah penutupan G6 `FEAT-PO-CLICKUP-FLOW`. Scope terbatas pada penambahan `apps/web/e2e/specs/browser-coverage-taskhub-brief.spec.ts`, pembaruan [coverage.md](../coverage.md), [testing.md](../testing.md), dan [TODO.md](../../../../TODO.md), tanpa perubahan kode aplikasi produk, RBAC, atau skema PostgreSQL.

## 2. Log perubahan

- Menambahkan `apps/web/e2e/specs/browser-coverage-taskhub-brief.spec.ts` yang menguji 4 skenario (`desktop-chromium` + `mobile-chromium` = 4 instans):
  - `C08`: Filter status Task Hub (`#task-status-filter` = `done` → reload → reset `ALL`).
  - `C10`: Filter folder `Tanpa Folder` (`unfiled=true`) bertahan saat reload.
  - `C09`: Filter keterlibatan Developer (`Melibatkan Saya`, `involvement=mine`) hanya menampilkan Feature yang memiliki Subtask terkait.
  - `D02`: PO menulis konteks/In Scope/Out of Scope Product Brief di `?tahap=prd`, menyetujui status (`Disetujui`), lalu membacanya kembali setelah reload.
- Memperbarui status `C08`, `C09`, `C10`, `D02` di [coverage.md](../coverage.md) (mengurangi gap terbuka dari `62` menjadi `58`).

## 3. Pemeriksaan awal

- `npm --prefix apps/web run typecheck` — `0` error.
- `npx --prefix apps/web playwright test --config=apps/web/e2e/playwright.config.ts --list browser-coverage-taskhub-brief.spec.ts` — 4 tests terdeteksi.
- Eksekusi penuh Playwright + PostgreSQL berjalan melalui GitHub Actions CI `e2e` pada PR Batch 1.
