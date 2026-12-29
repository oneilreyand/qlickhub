# ADR-060 — Calm blue replaces lime as the accent color

- **Status:** Accepted — berlaku saat PR ini di-merge Owner; SSoT: [UI §4](../3_UI_ATOMIC_DESIGN_SYSTEM.md)
- **Date:** 2026-12-30
- **Decision owner:** Owner. Di chat 2026-12-30, Owner meminta percobaan biru teduh, lalu meminta PR. Merge oleh Owner adalah persetujuan akhir atas warnanya
- **Policy IDs:** `UI-001`, `UI-005`, `SDLC-001`

## Context

Ada keluhan bahwa warna aplikasi membuat mata sakit. Di tema gelap, lime `#B1E743` dipakai untuk tombol,
menu aktif, garis, dan teks sekaligus. Di tema terang, teks sekunder `stone-400` hanya 2,5:1 di atas putih,
di bawah batas 4,5:1 pada UI §4.

## Decision

1. Warna utama menjadi biru teduh `#8DB4DA` di kedua tema, dengan teks charcoal `#141413` (8,5:1). Hover
   `#7AA5CF`, active `#6896C4`, teks aksen di tema terang `#1F4E79`.
2. Teks utama di tema gelap memakai `stone-200`. Teks sekunder memakai `stone-500` di tema terang dan
   `stone-400` di tema gelap. Teks terkecil 11 px.
3. Warna status tidak berubah. "Selesai" di Beranda memakai emerald supaya tidak tertukar dengan warna utama.
4. Penggantian dilakukan saat build oleh `apps/web/postcss.calm-blue.js` dan `apps/web/src/calm-colors.css`.
   Nama kelas di komponen tidak diubah.

## Consequences

- Identitas lime tidak lagi tampil di aplikasi.
- Kelas `bg-[#B1E743]` tampil biru. Ini utang yang disengaja: perubahan tetap kecil dan bisa dibatalkan dengan
  satu revert. Bila warna ini dipertahankan, langkah berikutnya memindahkan kelas itu ke token.
- Tidak ada perubahan API, data, atau izin.

## Alternatives

- Meredupkan lime menjadi `#A9C46C` di tema gelap saja: dicoba di branch `trial/calm-colors`. Identitas hijau
  tetap ada, tetapi tema terang masih memakai lime menyala.
- Mengganti ratusan kelas di komponen sekaligus: ditunda, karena sulit ditinjau dan dibatalkan sebelum
  warnanya terbukti cocok.
