# FEAT-PO-CLICKUP-FLOW — Product Owner Path

**Applicable Policy IDs:** DOC-005, FLOW-002, DOMAIN-005, RELEASE-001, RELEASE-002

## Inputs and preconditions

- Terautentikasi sebagai `po` pada Workspace aktif dan membuka Feature di `/work/features/:featureId`.

## Actions and decisions

- Mengatur Status, Prioritas, Jadwal Feature (`FLOW-004`/`DOMAIN-005`), dan Folder langsung dari `FeaturePropertiesBar`.
- Menyusun Plan, PRD, dan Task di kanvas utama sambil memantau `FeatureContextRail` (Rilis & Gate, Diskusi, Aktivitas & Bug).
- Meninjau QA Sign-off dan mencatat Keputusan Rilis (`approved` / `rejected`) di panel Rilis & Gate tanpa harus scroll ke paling bawah halaman.

## Outputs and handoff

- Scope, jadwal, dan keputusan rilis tercatat persisten di backend untuk ditindaklanjuti oleh Developer dan QA.
