# SESSION-CHECK-RESILIENCE — Tahap 4: Build Phase 01 — Pemeriksaan sesi yang jujur

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1.1, AC-1.2, AC-2.1, AC-2.2, AC-3.1, AC-3.2
**Applicable Policy IDs:** AUTH-001, AUTH-005, UI-001, TEST-001, AI-020

## 1. Approval Window

| Item                             | Isi                                                                                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | SESSION-CHECK-RESILIENCE P1                                                                                                             |
| Branch / baseline commit         | `fix/session-check-resilience` @ `50b7eb1c`                                                                                             |
| File/path yang diizinkan         | [breakdown](../breakdown.md) §2, test terkait, dokumen Feature ini dan AUTH-SINGLE-QUERY, `docs/features/FEATURE_CATALOG.md`, `TODO.md` |
| Urutan aksi yang diizinkan       | edit → test → commit → push branch → PR (Tier 2: tunggu label `owner-approved`); tanpa merge dan tanpa auto-merge oleh agent            |
| Pemeriksaan yang akan dijalankan | typecheck, suite API di PostgreSQL bersih, suite web, E2E sesi, `npm run validate`                                                      |
| Risiko & recovery                | Middleware dipakai semua route; recovery: revert commit                                                                                 |
| Masa berlaku                     | sampai PR dibuat                                                                                                                        |
| Disetujui                        | Owner melalui chat, 2026-12-23 17:26 WIB ("ok jalankan") atas usulan PR Login                                                           |

## 2. Log perubahan

| Task    | Ringkasan                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------- |
| P1-BE-1 | Token habis dan sesi habis menjadi `SESSION_EXPIRED`; galat database diteruskan ke penanganan galat umum |
| P1-BE-2 | Cookie berumur lebih dari lima menit diganti saat halaman dibuka                                         |
| P1-FE-1 | Layar "Sesi belum bisa diperiksa"; alasan ikut ke halaman masuk                                          |

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi

Tidak ada.
