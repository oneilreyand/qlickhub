# AUTH-SINGLE-QUERY — QA Path

**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-005

## Inputs and preconditions

Sesi aktif, revoked, kedaluwarsa, user terhapus, dan token dengan role lama.

## Actions and handoff

Pastikan seluruh skenario tetap mengembalikan `401` sesuai kode error kanonis (`SESSION_OVERRIDDEN` / `SESSION_EXPIRED` / `UNAUTHORIZED`) dan tidak ada kolom kredensial yang bocor.
