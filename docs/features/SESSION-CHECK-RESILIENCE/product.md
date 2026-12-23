# SESSION-CHECK-RESILIENCE — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** SDLC-001, AUTH-001, AUTH-005, UI-001, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                           | AC                                                                                                                                                                                       | Bukti minimum |
| ----- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| REQ-1 | Gangguan tidak mengeluarkan pengguna  | AC-1.1: jaringan putus atau server 5xx saat halaman dibuka menampilkan "Sesi belum bisa diperiksa" di alamat yang sama, tanpa isi halaman; "Coba Lagi" membuka halaman tanpa masuk ulang | E3            |
| REQ-1 |                                       | AC-1.2: galat database saat memeriksa sesi dijawab 500 dan tercatat di log, bukan 401                                                                                                    | E3            |
| REQ-2 | Sesi yang berakhir menyebut alasannya | AC-2.1: cookie atau sesi yang habis dijawab 401 `SESSION_EXPIRED`, dan halaman masuk menampilkan "Sesi Berakhir"                                                                         | E3            |
| REQ-2 |                                       | AC-2.2: tanpa cookie, cookie palsu, pengguna terhapus, atau peran berubah tetap 401 `UNAUTHORIZED` tanpa pesan; sesi yang dicabut tetap `SESSION_OVERRIDDEN`                             | E3            |
| REQ-3 | Membuka halaman memperpanjang sesi    | AC-3.1: cookie berumur lebih dari lima menit diganti saat halaman dibuka, dan sesinya ikut diperpanjang                                                                                  | E3            |
| REQ-3 |                                       | AC-3.2: cookie baru, pemanggil Bearer, dan sesi yang dicabut tidak menerima cookie                                                                                                       | E3            |

## 2. Peran

Sama untuk semua peran. Lihat [roles/](roles/).

## 3. User flow

Lihat diagram di [README](README.md) §3.

## 4. Wireframe per state

```text
┌──────────────────────────────────────────┐
│        Sesi belum bisa diperiksa         │
│  Sambungan ke server terganggu. Periksa  │
│      koneksi Anda, lalu coba lagi.       │
│              [ Coba Lagi ]               │
└──────────────────────────────────────────┘
```

| State                                           | Tampilan                                                       |
| ----------------------------------------------- | -------------------------------------------------------------- |
| Memeriksa                                       | Pemuatan yang sudah ada                                        |
| Jaringan putus                                  | Seperti di atas                                                |
| Server terganggu atau batas permintaan tercapai | Judul dan tombol yang sama, dengan pesan API                   |
| Sesi habis                                      | Halaman masuk dengan peringatan "Sesi Berakhir" yang sudah ada |

Memakai ulang `ErrorBoundaryFallback`; tidak ada komponen baru.
