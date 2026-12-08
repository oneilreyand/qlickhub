# E2E-BROWSER-COVERAGE — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — Owner, 2026-11-19
**Applicable Policy IDs:** AI-002, SDLC-001, TEST-001

## 1. Masalah

Cakupan browser saat ini menitikberatkan Feature, QA, dan Subtask. Auth, Workspace, folder Task Hub, dan laporan belum memiliki pemeriksaan browser setara, sehingga regresi alur dan UI dapat lolos.

## 2. Bukti masalah

Inspeksi E1: enam file spec awal dalam `apps/web/e2e/specs/`; runner pada `apps/web/e2e/run.mjs`; CI E2E pada `.github/workflows/ci.yml`. Run penuh Agy telah dijalankan; kegagalan spec lama masih ditriase dan belum membuktikan bug produk.

## 3. Siapa yang terdampak

Owner, PO, Developer, QA sebagai pengguna alur lintas peran; Antigravity sebagai eksekutor suite.

## 4. Bila tidak dikerjakan

Perubahan pada area tanpa cakupan browser dapat lolos tanpa bukti alur dan tampilan responsif.

## 5. Metrik sukses

Setiap ID katalog punya status automasi atau gap; tes baru terdaftar dan lulus pada dua proyek Chromium; eksekusi PostgreSQL disposable dan trace kegagalan dapat diverifikasi. Run penuh Agy: 51 lulus, 10 gagal, 1 skip dari 62 instans pada run penuh terbaru.

## 6. Batasan dan di luar scope

Tidak mengubah perilaku aplikasi, RBAC, skema, migrasi, dependency, atau Production.

## 7. Unknown

Antigravity berhasil menjalankan runner lokal. Pemeriksaan PostgreSQL dari sandbox awalnya gagal karena pembatasan koneksi; di luar sandbox koneksi lokal berhasil. Penyebab dua kegagalan spec lama dan 64 gap browser masih terbuka.
