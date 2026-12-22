# ROLE-REPORTS — Owner and Admin Path

**Applicable Policy IDs:** DOC-005, FLOW-013, AUTH-002

## Inputs and preconditions

Anggota aktif sebagai Owner atau Admin di Workspace yang tidak diarsipkan.

## Actions and decisions

- P1: melihat bagian Feature yang sama dengan PO untuk Workspace-nya, ditambah hambatan yang PIC-nya dia.
- Bila ia mengerjakan Subtask sendiri, ada tab Developer atau QA.
- P2a: menu Laporan Saya hanya tampil bila ia punya Subtask yang belum selesai, atau menjadi PO, Developer,
  atau QA di Workspace aktif lain. Alamat `/my-report` tetap bisa dibuka. Menu diperiksa saat aplikasi dimuat.
- P2b: "Perlu tindakanmu" tersedia di Leader Hub. Sampai itu ada, keputusan yang menunggu ada di Tugas Saya.

## Outputs and handoff

Pantauan tim tetap di [Leader Hub](../../LEADER-PIPELINE-HUB/README.md).
