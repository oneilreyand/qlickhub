# OWNER-ONLY-ADMIN-ROLE — Owner / Admin Path

**Applicable Policy IDs:** DOC-005

## Inputs and preconditions

Owner atau Admin membuka Anggota & Akses atau Undang anggota.

## Actions and decisions

Owner memberi, mengubah, dan menghapus Admin. Admin mengelola PO, Developer, QA, dan Support; untuk Admin baru Admin meminta Owner.

## Outputs and handoff

Keanggotaan dengan peran yang benar; penolakan `403` bagi Admin yang mencoba mengelola Admin.
