# ADR-048 — Bug sources, developer-reported bugs and triage

- **Status:** Accepted — G2 BUG-SOURCES disetujui Owner 2026-12-08 ("ok jalankan" atas rekomendasi G2); SSoT: `2_WORKFLOW_AND_ROLES.md` §2 dan §6, `QA-011`; ringkasan `RELEASE-001` diperbarui di BI-P2 bersama penegakan pengecualian `rejected` (status itu baru bisa dibuat oleh triase BI-P2)
- **Date:** 2026-12-07
- **Decision owner:** Owner; arah disetujui di G0/G1 program BUG-INTAKE-SLA 2026-12-01 (opsi 4.4, D1, D4)
- **Feature:** [BUG-SOURCES](../features/BUG-SOURCES/README.md)

## Context

Hanya Owner/Admin/QA yang boleh membuat bug, dan setiap bug langsung berstatus `open` dengan Feature,
Requirement dan assignee Developer wajib. Temuan Developer dan bug production tidak punya jalur masuk, dan
asal bug tidak tercatat.

## Decision

1. **Asal bug:** kolom `bugs.source` (`dev_finding`, `qa_test`, `production`, `user_ticket`) wajib untuk
   setiap bug; bug lama diisi dari `environment`. Environment menambah `development`.
2. **Developer mencatat:** Developer yang boleh membaca Feature (`AUTH-013`) boleh membuat bug hanya dengan
   `source = dev_finding`. Server memaksa status `needs_triage`; Requirement dan assignee boleh kosong.
3. **Triase:** hanya QA, Owner, atau Admin yang mengubah `needs_triage` menjadi `open` (severity final,
   assignee Developer, Requirement wajib untuk `dev_finding`/`qa_test`) atau `rejected` (`duplicate` dengan
   bug asal di Feature yang sama, atau `not_a_bug` dengan alasan). Bug `needs_triage` tidak masuk antrean
   perbaikan atau retest.
4. **Gate rilis:** `needs_triage` tetap menahan gate `unverified_bugs`; `rejected` tidak dihitung.
5. **Requirement bersyarat:** boleh kosong untuk `production` dan `user_ticket`, dan untuk bug yang masih
   `needs_triage`/`rejected`; ditegakkan dengan CHECK di database.

## Alternatives and consequences

Developer membuat bug langsung `open` ditolak (data kotor masuk antrean). Model terpisah untuk temuan
Developer ditolak (statistik bug pecah). Konsekuensi: migrasi aditif dengan CHECK bersyarat, aturan
pembuat bug berubah (perlu baris baru di `POLICY_REGISTRY.md` saat Accepted), dan test regresi gate rilis.
