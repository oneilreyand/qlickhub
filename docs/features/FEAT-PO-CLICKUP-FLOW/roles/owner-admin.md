# FEAT-PO-CLICKUP-FLOW — Owner / Admin Path

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, FLOW-002, RELEASE-002

## Inputs and preconditions

- Terautentikasi dengan peran `owner` atau `admin` pada Workspace aktif.

## Permitted actions and decisions

- Mengedit properti planning Feature secara inline di `FeaturePropertiesBar` (Status, Prioritas, Rentang Tanggal, Folder).
- Meninjau Rilis & Gate, Diskusi, serta Aktivitas & Bug di `FeatureContextRail`, dan mencatat Keputusan Rilis PO (`RELEASE-002`).
- Aturan otorisasi kanonis tetap berasal dari [Architecture §5](../../../1_ARCHITECTURE.md#5-model-keamanan--otorisasi-rbac); dokumen ini tidak memberi izin baru.

## Outputs and handoff

- Perubahan properti tersimpan via `PATCH /tasks/:id` dan terpantau di Aktivitas serta Readiness Snapshot.
