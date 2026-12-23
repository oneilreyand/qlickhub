# SESSION-CHECK-RESILIENCE — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-23 ("ok jalankan")
**Applicable Policy IDs:** SDLC-001, AUTH-001, UI-001

## 1. Masalah

Pengguna bisa terlempar ke halaman masuk tanpa penjelasan, juga ketika sesinya masih berlaku.

## 2. Bukti masalah

| Bukti                                                                                                                                                                                   | Sumber                                                 | Level |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----- |
| Sesi Owner berakhir saat halaman Production dibuka; halaman masuk tampil tanpa alasan. `GET /v1/auth/session` dan `POST /v1/auth/refresh` menjawab 401. Penyebabnya `unknown`           | Browser, Production, 2026-12-23 17:12 WIB              | E4    |
| `ProtectedRoute` menganggap setiap kegagalan `getSession` (jaringan, 5xx, 429) sebagai "belum masuk". Pemeriksaan ini berjalan setiap kali halaman dibuka                               | `ProtectedRoute.tsx` @ 50b7eb1c                        | E1    |
| `authenticate` menangkap galat database saat memeriksa sesi dan menjawab 401, tanpa log                                                                                                 | `authenticate.ts` @ 50b7eb1c                           | E1    |
| Pesan "Sesi Berakhir" di halaman masuk menunggu `reason=session_expired`, tetapi tidak ada kode yang mengirimnya                                                                        | `LoginPage.tsx`, `apiClient.ts` @ 50b7eb1c             | E1    |
| Cookie hanya diperpanjang setelah 10 menit di satu halaman. Hitungannya mulai lagi setiap halaman dimuat ulang, jadi orang yang sering memuat ulang keluar saat cookie pertamanya habis | `SessionTimeoutModal.tsx`, `auth.routes.ts` @ 50b7eb1c | E1    |

## 3. Siapa yang terdampak

| Role  | Situasi                                            | Seberapa sering                              | Dampak                                                      |
| ----- | -------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------- |
| Semua | Membuka halaman saat koneksi atau server terganggu | `unknown`; satu kejadian tercatat 2026-12-23 | Harus masuk ulang dan kehilangan halaman yang sedang dibuka |

## 4. Bila tidak dikerjakan

Gangguan singkat tetap terasa seperti dikeluarkan, dan sebab sesi berakhir tidak bisa dilacak.

## 5. Metrik sukses

Gangguan jaringan, server, atau database tidak mengeluarkan siapa pun, dan sesi yang berakhir selalu
menyebut alasannya.

## 6. Batasan dan di luar scope

Lama sesi, batas lima sesi, batas diam 30 menit, dan alur masuk tidak berubah.
