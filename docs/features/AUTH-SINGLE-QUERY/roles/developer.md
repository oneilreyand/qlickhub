# AUTH-SINGLE-QUERY — Developer Path

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-005

## Inputs and preconditions

Route Express di belakang middleware `authenticate`.

## Actions and handoff

`req.authUser` tersedia dengan kolom profil aman untuk handler yang memerlukannya; perubahan ini tetap fail-closed untuk sesi revoked, expired, user terhapus, atau role berubah.
