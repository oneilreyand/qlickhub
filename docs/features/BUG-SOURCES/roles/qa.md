# BUG-SOURCES — QA Path

**Applicable Policy IDs:** DOC-005, AUTH-013

## Inputs and preconditions

QA anggota Workspace; bug berstatus Perlu triase.

## Actions and evidence

Buka `/bugs` tab Perlu triase. Terima (severity final, assignee Developer, Requirement bila wajib),
tandai duplikat (pilih bug asal), atau tandai bukan bug (alasan wajib). Setiap keputusan tercatat di
activity bug.

## Outputs and handoff

Bug diterima masuk alur perbaikan → retest yang ada; bug ditolak tidak menahan gate rilis.
