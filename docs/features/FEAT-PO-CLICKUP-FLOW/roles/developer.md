# FEAT-PO-CLICKUP-FLOW — Developer Path

**Applicable Policy IDs:** DOC-005, AUTH-002, AUTH-008, AUTH-013, FLOW-001

## Inputs and preconditions

- Terautentikasi sebagai `dev` pada Workspace aktif dan memiliki keterkaitan tugas pada Feature (`AUTH-013`).

## Actions and implementation evidence

- Membaca properti Feature (Status, Prioritas, Jadwal, Folder, Kesiapan Rilis) dalam mode baca-saja (`FLOW-002`).
- Membaca dan membalas pesan di tab Diskusi pada `FeatureContextRail` (edit/hapus hanya untuk pesan milik sendiri sesuai `AUTH-008`).

## Outputs and handoff

- Memahami konteks scope, jadwal induk, serta umpan balik diskusi sebelum mengirim kandidat ke QA.
