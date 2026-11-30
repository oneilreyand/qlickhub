# E2E-BROWSER-COVERAGE — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — Owner, 2026-11-19
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** AI-004, SDLC-001, SDLC-002, TEST-001, UI-003

## 1. Tujuan dan pengguna

QA/Owner perlu tes browser yang Agy bisa jalankan dan audit dengan bukti primer.

## 2. Requirement dan Acceptance Criteria

| Req         | AC  | Kriteria                                                                                                         | Bukti minimum                 |
| ----------- | --- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Cakupan     | AC1 | Semua ID katalog A–K dipetakan ke spec/assertion atau gap UAT beralasan.                                         | E1 matriks dan E2 daftar test |
| Persistensi | AC2 | Mutasi/penolakan akses penting lewat UI/API autentikasi dan PostgreSQL disposable; penolakan tidak menulis data. | E3 run dan readback           |
| UI          | AC3 | Sampel area kritis diperiksa pada 390/768/1440, light/dark, keyboard dan state yang relevan.                     | E4 screenshot/trace           |
| Triase      | AC4 | Kegagalan menyimpan trace, screenshot/video dan langkah reproduksi; tes tidak dilemahkan untuk hijau.            | E2/E4 artefak run             |

## 3. User flow

Agy menjalankan runner → migrasi kanonikal pada DB disposable → browser login per role → aksi UI/API → assertion → artefak → reviewer memeriksa bukti primer. Bila gagal, catat route, role, data, langkah, expected/actual, trace.

## 4. Wireframe per state

Tidak ada layar produk baru atau berubah. Pemeriksaan memakai UI SSoT `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md` §6–§7: default, loading, empty, error, disabled, permission-denied pada route yang relevan. Viewport 390/768/1440 dan theme light/dark direkam per spec. Test page tidak menambah komponen Atomic.

## 5. Data, contract, authorization

[contracts.md](contracts.md), [authorization.md](authorization.md), dan [roles/](roles/) berlaku.

## 6. Di luar scope

Perbaikan bug produk, endpoint baru, migrasi, Production, dan perubahan permission.

## 7. Unknown yang tersisa

Hasil runtime Agy telah tersedia untuk spec baru dan sebagian spec awal; suite penuh masih memiliki dua kegagalan. Perangkat fisik untuk push/eksternal belum diuji; dicatat sebagai gap, bukan pass.
