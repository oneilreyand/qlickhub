# ADR-057 — A Test Case needs an Acceptance Criterion before it becomes active

- **Status:** Accepted — Owner melalui chat, 2026-12-23 ("boleh"); SSoT: `QA-001`
- **Date:** 2026-12-23
- **Decision owner:** Owner
- **Feature:** [SINGLE-TEST-CASE-SOURCE](../features/SINGLE-TEST-CASE-SOURCE/README.md); melengkapi [ADR-015](ADR-015-QA-DIRECT-TEST-CASE-ACTIVATION.md) dan [ADR-032](ADR-032-AUTO-READINESS-BASELINE-AND-QA-TEST-CASE-LIFECYCLE.md)

## Context

Pemetaan Acceptance Criterion (AC) terkunci begitu revisi Test Case aktif. Draf tanpa AC tetap bisa
diaktifkan, lalu tidak pernah dihitung mencakup AC mana pun, dan gate rilis berhenti di
`acceptance_criteria_uncovered`. Halaman ubah juga mengunci pilihan AC untuk draf sambil mewajibkan
minimal satu AC, sehingga draf tersebut tidak dapat disimpan.

## Decision

1. Perubahan status menjadi `active` ditolak (422) bila revisi terbaru belum memetakan minimal satu AC.
   Berlaku untuk setiap peran yang boleh mengaktifkan.
2. Selama Test Case masih draf, QA yang ditugaskan memilih AC di halaman ubah. Setelah aktif, AC terkunci.
3. Web menjelaskan syarat ini dan mengunci tombol Aktifkan, tetapi server yang menegakkannya (`AUTH-002`).

## Consequences

- Hak akses tidak bertambah, tidak ada migrasi, dan bentuk API tidak berubah.
- Test Case aktif yang sudah ada tidak diubah.
- **Belum tercakup:** pembuatan langsung aktif dengan `qaSubtaskId` dan impor spreadsheet dalam scope QA
  masih menghasilkan Test Case aktif tanpa AC. Keduanya diputuskan bersama pembatasan impor (ADR-001 butir 4).

## Alternatives

Mengizinkan pemetaan AC pada revisi aktif yang belum pernah dijalankan: ditunda, karena mengubah aturan
revisi yang tidak dapat diubah.
