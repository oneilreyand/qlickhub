# BATCH-DELIVERY-TRACE — Developer Path

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-013

## Inputs and preconditions

Pengguna memiliki keanggotaan aktif sebagai `dev` di Workspace aktif.

## Actions and handoff

Saat membuka Task Hub, backend hanya mengembalikan ringkasan untuk Feature yang boleh dibaca (`AUTH-013`); Feature lain mengembalikan `status: 'forbidden'` tanpa membocorkan jumlah Requirement atau pengujian.
