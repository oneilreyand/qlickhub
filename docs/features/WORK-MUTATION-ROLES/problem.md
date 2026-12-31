# WORK-MUTATION-ROLES — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — keputusan K9, K12, dan K13 disetujui oleh Owner melalui chat, 2026-12-27
**Applicable Policy IDs:** SDLC-001, AUTH-002

## 1. Masalah

Server memeriksa peran, tetapi tidak memeriksa apakah orangnya memang mengerjakan Feature itu. Beberapa
jalur biasa juga lebih longgar daripada jalur resminya.

## 2. Bukti masalah

Temuan RFA-002, RFA-030, RFA-031, RFA-032, RFA-033, RFA-067, RFA-074, dan RFA-179 pada ROLE-FEATURE-AUDIT.
Test di [testing.md](testing.md) gagal pada baseline `27b8d4c6` dan lulus sesudah perubahan.

## 3. Siapa yang terdampak

PO dan QA yang mengandalkan hasil tinjauan; Owner yang membaca riwayat dan laporan.

## 4. Bila tidak dikerjakan

Kerjaan bisa dinyatakan selesai oleh orang yang tidak mengujinya, dan kerjaan tertinggal pada orang yang
perannya sudah berubah.

## 5. Metrik sukses

Setiap jalur yang ditolak aturan baru menjawab `400`, `403`, atau `409`, dibuktikan test PostgreSQL yang
gagal sebelum perubahan.

## 6. Unknown

Apakah di Production ada izin membuat Task tanpa tanggal akhir. Tidak ada layar untuk memberikannya, jadi
kemungkinan besar tidak ada.
