# SESSION-CHECK-RESILIENCE — Tahap 5: Test & Review

**Status:** Menunggu persetujuan
**Gerbang:** G5 — verifier/CI
**Applicable Policy IDs:** TEST-001, AI-010, SDLC-001

Environment: Node 24; PostgreSQL 16 sekali pakai, dibuat kosong lalu `db:migrate --env test`. E2E
memakai database terpisah yang dibuat `run.mjs`.

## 1. Matriks AC → bukti

| AC     | Bukti                                                                                                                    | Level | Status |
| ------ | ------------------------------------------------------------------------------------------------------------------------ | ----- | ------ |
| AC-1.1 | E2E `auth-session-check` (koneksi putus dan 500, desktop + ponsel); `ProtectedRoute.test.tsx`                            | E3    | Lulus  |
| AC-1.2 | `sessionCheckResilience.test.ts`: query yang ditolak PostgreSQL dijawab 500 dan tercatat                                 | E3    | Lulus  |
| AC-2.1 | `sessionCheckResilience.test.ts` (cookie habis); `authenticateQueryCount.test.ts` (sesi habis); E2E `auth-session-check` | E3    | Lulus  |
| AC-2.2 | `sessionCheckResilience.test.ts`; `authenticateQueryCount.test.ts`; `ProtectedRoute.test.tsx`                            | E3    | Lulus  |
| AC-3.1 | `sessionCheckResilience.test.ts`: cookie baru, masa berlaku lebih panjang, sesi ikut diperpanjang                        | E3    | Lulus  |
| AC-3.2 | `sessionCheckResilience.test.ts`                                                                                         | E3    | Lulus  |

## 2. Outcome pemeriksaan

| Perintah                                             | Hasil                            |
| ---------------------------------------------------- | -------------------------------- |
| `npm --prefix apps/api run test:integration`         | 1.017 lulus, 0 gagal, 0 dilewati |
| `npm --prefix apps/web run test`                     | 1.183 lulus (200 file), 0 gagal  |
| E2E `auth-session-check` dan `browser-coverage-auth` | 12/12 lulus (desktop + ponsel)   |
| `npm run validate`                                   | exit 0                           |

E2E penuh menunggu CI.

Dua ekspektasi lama diperbarui karena perilakunya memang berubah: `authenticateQueryCount` sekarang
mengharapkan `SESSION_EXPIRED` untuk sesi habis, dan test `ProtectedRoute` yang mewakili penolakan API
sekarang menyertakan status 401 (sebelumnya galat tanpa status, yang kini berarti gangguan jaringan).

## 3. Quality review (AI-010)

- Reuse: layar gangguan memakai `ErrorBoundaryFallback`; perpanjangan memakai `touchSession`; pembuatan cookie yang tadinya ditulis dua kali kini satu fungsi `setAccessCookie`.
- Duplikasi: alamat halaman masuk dan alasannya satu fungsi `loginPathFor`, dipakai `apiClient` dan `ProtectedRoute`.
- Kode usang: none found.
- Verifier independen: belum — menunggu CI dan review Owner pada PR.

## 4. Gap

- Penyebab sesi Owner berakhir pada 2026-12-23 17:12 WIB belum diketahui. Setelah rilis, alasannya tampil di halaman masuk.
- `POST /v1/auth/login` masih menjawab "email atau kata sandi salah" bila database gagal. Dicatat sebagai lanjutan, tidak diubah di sini.
