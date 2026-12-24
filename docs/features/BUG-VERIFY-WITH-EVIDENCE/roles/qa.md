# BUG-VERIFY-WITH-EVIDENCE — QA Path

**Applicable Policy IDs:** DOC-005, QA-003, QA-007, QA-008, QA-012

## Inputs and preconditions

Bug berstatus Menunggu retest, tanpa Test Run asal, dan QA memenuhi syarat di
[authorization.md](../authorization.md). Untuk bug production dan tiket, tindak lanjut sudah lengkap.

## Actions and evidence

Uji ulang perbaikan, lalu catat Lulus atau Gagal, environment, dan minimal satu gambar atau video.

## Outputs and handoff

Lulus: bug Terverifikasi dan tidak lagi menahan rilis atau tiket. Gagal: bug kembali ke Developer dengan
hasil aktual.
