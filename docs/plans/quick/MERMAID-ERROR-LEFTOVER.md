# QUICK — MERMAID-ERROR-LEFTOVER Gambar error Mermaid tidak lagi tertinggal di bawah halaman

**Status:** Selesai
**WRA:** 1/16 — perilaku satu komponen yang dipakai beberapa layar (1); satu lapisan frontend, tanpa API, kontrak, data, migrasi, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: bila kode diagram salah tulis, gambar bom "Syntax error in text — mermaid version 11.17.2" muncul di bawah sidebar, di luar tata letak aplikasi.
- Bukti: screenshot pengguna di `/work/subtasks/:taskId` Production, 2026-12-22; direproduksi di aplikasi lokal dengan Mermaid 11.17.2: satu elemen `dmmd-*` tertinggal di `<body>`.
- Penyebab: saat `render` gagal, Mermaid menggambar errornya sendiri ke `<body>` dan membiarkannya kecuali `suppressErrorRendering` aktif. `MermaidViewer` sudah punya kartu "Gagal Merender Diagram Alur", jadi gambar itu hanya duplikat.

## Perubahan

- File/path: `apps/web/src/components/ui/molecules/MermaidViewer.tsx`; `apps/web/src/components/ui/molecules/__tests__/MermaidViewer.test.tsx` (baru); kartu ini.
- Isi: `suppressErrorRendering: true` pada konfigurasi Mermaid.
- Bukan scope: isi diagram yang salah tulis, teks kartu galat, dan cara Mermaid dimuat dari CDN.

Policy: `UI-001`, `SDLC-002`.

## Acceptance Criteria → bukti

| AC                                                                                               | Bukti (E-level) | Perintah / observasi                                                               |
| ------------------------------------------------------------------------------------------------ | --------------- | ---------------------------------------------------------------------------------- |
| AC-1: Diagram yang salah tulis hanya menampilkan kartu galat; tidak ada sisa elemen di `<body>`. | E2, E4          | `MermaidViewer.test.tsx`; aplikasi lokal dengan Mermaid 11.17.2 (desktop + ponsel) |
| AC-2: Diagram yang benar tetap tampil.                                                           | E4              | Aplikasi lokal dengan Mermaid 11.17.2 (desktop + ponsel)                           |

## Approval Window

- Task / baseline: MERMAID-ERROR-LEFTOVER @ 66b09369
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge dan tanpa auto-merge oleh agent
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah API, kontrak, atau file lain.

**Disetujui:** Owner melalui chat, 2026-12-22 — "ok jalankan" atas usulan PR terpisah untuk `MermaidViewer.tsx`.

## Hasil

- `npm --prefix apps/web run test` — exit 0 — 1.160 lulus (198 file), 0 gagal.
- `npm --prefix apps/web run build` — exit 0; `npm run validate` — exit 0.
- Kontrol negatif: test baru gagal terhadap `MermaidViewer.tsx` dari `main`.
- Aplikasi lokal (PostgreSQL 16 sekali pakai, Playwright, Mermaid 11.17.2 disajikan dari paket npm karena CDN tidak terjangkau): sebelum perbaikan 1 sisa elemen, sesudahnya 0; diagram yang benar tetap tampil. Spec ini tidak di-commit karena bergantung pada paket Mermaid yang bukan dependency repo.
- PR dan tier: Tier 1.
- Gap: E2E penuh tidak dijalankan lokal; dijalankan CI.
