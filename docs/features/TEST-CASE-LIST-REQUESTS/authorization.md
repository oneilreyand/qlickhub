# TEST-CASE-LIST-REQUESTS — Authorization

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, QA-001

Tidak ada aturan akses yang berubah. `test-executions` tetap memeriksa keanggotaan Workspace dan akses
ke Subtask sebelum membaca apa pun. AC yang ikut dikirim sudah bisa dibaca anggota yang sama lewat
endpoint per revisi, yang syaratnya lebih longgar.

Aktivasi tetap diputuskan server ([ADR-057](../../adr/ADR-057-ACTIVE-TEST-CASE-NEEDS-CRITERIA.md)).
