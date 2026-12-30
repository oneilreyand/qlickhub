# ADR-061 — Three colors: blue, amber, rose

- **Status:** Accepted — berlaku saat PR ini di-merge Owner; SSoT: [UI §4](../3_UI_ATOMIC_DESIGN_SYSTEM.md)
- **Date:** 2026-12-30
- **Decision owner:** Owner. Di chat 2026-12-30, Owner meminta hanya 2–3 warna, lalu memilih Selesai berwarna biru
- **Policy IDs:** `UI-001`, `UI-005`, `SDLC-001`
- **Menggantikan:** [ADR-060](ADR-060-CALM-BLUE-ACCENT.md) butir 3 (Selesai memakai emerald)

## Context

Aplikasi memakai sembilan keluarga warna atau lebih. Emerald sendiri dipakai 485 kali untuk status selesai, area
QA, dan ikon hiasan, sehingga warna tidak memberi tahu apa yang perlu ditindak.

## Decision

1. Selain abu-abu, hanya ada tiga warna. Biru untuk aksi, sedang dikerjakan, dan selesai; amber untuk perlu
   perhatian; rose untuk masalah.
2. Selesai dan Lulus tampil biru penuh dengan ikon centang. Sedang dikerjakan tampil biru tipis.
3. Area, role, dan jenis dokumen memakai abu-abu dan dibedakan lewat tulisannya.
4. Batang jadwal Subtask diwarnai menurut status, bukan area. Legendanya ikut berubah.
5. Keluarga warna Tailwind lain diarahkan ke empat warna itu di `apps/web/tailwind.config.js`, sehingga kelas
   lama atau baru tidak bisa memunculkan warna lain.

## Consequences

- Nama kelas seperti `text-emerald-600` tetap ada di kode tetapi tampil biru. Pembersihan nama kelas menyusul.
- "Lulus" tidak lagi hijau. Pembedanya dari "Gagal" adalah warna, ikon, dan tulisan.
- Badge Selesai memakai biru yang sama dengan tombol utama; centang dan bentuk pil menjadi pembedanya.
- Tidak ada perubahan API, data, atau izin.

## Alternatives

- Hijau khusus Selesai dan Lulus: ditolak Owner, karena menambah warna keempat.
- Abu-abu dengan centang untuk Selesai: tidak dipilih Owner.
