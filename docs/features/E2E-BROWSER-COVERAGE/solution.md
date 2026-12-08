# E2E-BROWSER-COVERAGE — Tahap 1: Opsi Solusi

**Status:** Disetujui
**Gerbang:** G1 — Owner, 2026-11-19
**Problem:** [problem.md](problem.md)
**ADR:** Tidak perlu; aturan produk tidak berubah.
**Applicable Policy IDs:** AI-002, SDLC-001, TEST-001

## 1. Kondisi sekarang

Playwright Chromium, runner database disposable, dan artefak trace sudah tersedia di `apps/web/e2e/`.

## 2. Opsi

| Aspek                  | A: perluas Playwright           | B: kerangka baru             | 0: tidak dikerjakan    |
| ---------------------- | ------------------------------- | ---------------------------- | ---------------------- |
| Pro                    | Reuse runner dan CI             | Isolasi baru                 | Tanpa biaya saat ini   |
| Kontra                 | Perlu factory dan waktu browser | Dependency/operasional ganda | Gap tetap terbuka      |
| Data/migrasi           | Tidak ada                       | Tidak ada                    | Tidak ada              |
| Authorization/contract | Tetap; diuji                    | Tetap; diuji                 | Gap tes tetap          |
| Risiko                 | Tes rapuh bila selector berubah | Fragmentasi                  | Regresi tak terdeteksi |

## 3. Rekomendasi

A dipilih agar log, PostgreSQL disposable, dan trace berada di pipeline yang sudah ada.

## 4. Dampak policy

Tidak mengubah policy; ADR tidak diperlukan.

## 5. Keputusan

Owner menyetujui paket plan dan Approval Window dengan balasan `setuju`, 2026-11-19. Tidak ada persetujuan untuk PR, merge, atau deploy.
