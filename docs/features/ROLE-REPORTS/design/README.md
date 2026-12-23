# ROLE-REPORTS — Design Exports

**Status:** Disetujui Owner melalui chat, 2026-12-22
**Policy:** `DOC-007` ([ADR-037](../../../adr/ADR-037-DESIGN-ASSET-WORKFLOW.md))
**Sumber kerja:** canvas Design "Laporan per peran" (privat, bukan acuan resmi):
https://claude.ai/artifact/VJmr84Vwx9Xp8Q4HRvN1ZP
**Sumber di repo:** [`source/`](source/Main.dc.html) — artboard `.dc.html`

Semua nama, angka, dan tanggal di gambar adalah contoh.

| File                                           | Artboard        | Desktop 1280 | HP 390 |
| ---------------------------------------------- | --------------- | ------------ | ------ |
| `01-developer.webp`, `01-developer-phone.webp` | `Main`, `DevHp` | Ada          | Ada    |
| `02-qa.webp`, `02-qa-phone.webp`               | `Qa`, `QaHp`    | Ada          | Ada    |
| `03-po.webp`, `03-po-phone.webp`               | `Po`, `PoHp`    | Ada          | Ada    |
| `04-laporan-tim.webp`                          | `Leader`        | Ada          | —      |

`04-laporan-tim.webp` dibangun di P2b, disetujui Owner melalui chat 2026-12-23. Varian Dark tidak digambar; pemetaannya mengikuti ADR-034.

## Beda antara gambar dan aplikasi

| Di gambar                    | Di aplikasi                                           | Alasan                                                                   |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------ |
| "7 pertanyaan" (HP)          | "Pertanyaan tim", satu baris per pesan, dengan isinya | Satu pesan bisa berisi banyak pertanyaan; sistem tidak menghitung isinya |
| "Menunggu jawaban PO"        | "Menunggu jawaban"                                    | Penjawabnya bisa orang yang disebut atau pelaksana task                  |
| "Terhambat 4 hari"           | "Terhambat 4 hari kerja"                              | Dihitung dengan kalender Workspace                                       |
| "Bug ditugaskan kemarin"     | "Dilaporkan kemarin"                                  | Tanggal penugasan tidak disimpan                                         |
| Tabel di semua lebar desktop | Daftar sampai 1179 px                                 | Sidebar memakai tempat; tabel akan terpotong                             |
| Batang navy                  | Batang hitam                                          | Token yang sudah dipakai grafik beban                                    |
