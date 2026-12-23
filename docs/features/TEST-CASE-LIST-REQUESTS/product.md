# TEST-CASE-LIST-REQUESTS — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** SDLC-001, PERF-001, QA-001, UI-001, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                                            | AC                                                                                                                                                            | Bukti minimum |
| ----- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| REQ-1 | Daftar Test Case dimuat tanpa permintaan per Test Case | AC-1.1: `test-executions` membawa AC dari revisi yang berlaku: revisi aktif untuk Test Case aktif, selain itu revisi terbaru; AC yang dikecualikan tidak ikut | E3            |
| REQ-1 |                                                        | AC-1.2: jumlah query sama untuk satu dan banyak Test Case                                                                                                     | E3            |
| REQ-1 |                                                        | AC-1.3: halaman menampilkan kode AC setiap Test Case tanpa permintaan tambahan                                                                                | E2            |
| REQ-2 | Mengaktifkan banyak draf tidak tertahan                | AC-2.1: setelah Aktifkan, hanya daftar, ringkasan QA, dan panel persetujuan yang dimuat ulang                                                                 | E2            |
| REQ-2 |                                                        | AC-2.2: membuka halaman dan mengaktifkan 15 dari 16 draf di bawah 100 permintaan                                                                              | E3            |
| REQ-2 |                                                        | AC-2.3: draf tanpa AC tetap tidak bisa diaktifkan; penolakan server tampil sebagai pesan                                                                      | E2            |
| REQ-3 | "Coba Lagi" memuat ulang                               | AC-3.1: di halaman buat, ubah, dan jalankan Test Case, "Coba Lagi" memuat halaman yang sama; tombol kedua kembali ke Tugas Saya                               | E2            |

## 2. Peran

QA. Peran lain hanya membaca daftar yang sama. Lihat [roles/](roles/).

## 3. User flow

Lihat diagram di [README](README.md) §3.

## 4. Wireframe per state

Tampilan daftar tidak berubah. Halaman gagal dimuat memakai `ErrorBoundaryFallback` yang sudah ada:

```text
┌──────────────────────────────────────────────┐
│            Halaman tidak tersedia            │
│   Test Case tidak dapat dimuat. Coba lagi,   │
│          atau kembali ke Tugas Saya.         │
│   [ Coba Lagi ]   [ Kembali ke Tugas Saya ]  │
└──────────────────────────────────────────────┘
```

| State                                                | Tampilan                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------- |
| AC belum dipilih                                     | "Aktifkan" terkunci dengan keterangan yang sudah ada              |
| Kode AC belum diketahui (jejak Feature gagal dimuat) | Nomor TC tanpa kode; tidak dianggap "belum ada AC"                |
| Siklus uji gagal dimuat                              | Daftar tetap tampil, dengan pesan galat di atasnya                |
| Halaman dibuka tanpa Subtask                         | "Coba Lagi" tetap ke Tugas Saya karena tidak ada yang bisa dimuat |
