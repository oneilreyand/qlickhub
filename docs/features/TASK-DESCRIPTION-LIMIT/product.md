# TASK-DESCRIPTION-LIMIT — Tahap 2: PRD

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner melalui chat, 2026-12-22 ("ok jalankan")
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** SDLC-001, CONTRACT-001, UI-001, UI-003, TEST-001

## 1. Requirement dan AC

| ID    | Requirement                                      | AC                                                                                                                                                                                                              | Bukti minimum |
| ----- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| REQ-1 | Deskripsi Feature/Subtask sampai 20.000 karakter | AC-1.1: teks di atas 5.000 sampai tepat 20.000 karakter tersimpan dan terbaca utuh lewat API, MCP, dan browser                                                                                                  | E3, E4        |
|       |                                                  | AC-1.2: 20.001 karakter ditolak 400 dengan nama kolom dan batasnya; data tidak berubah                                                                                                                          | E3            |
|       |                                                  | AC-1.3: aturan siapa yang boleh mengubah task tidak berubah (QA lain tetap 403)                                                                                                                                 | E3            |
| REQ-2 | Batas terlihat sebelum Simpan                    | AC-2.1: semua editor deskripsi menampilkan jumlah terpakai/batas; di atas batas muncul pesan, jumlah yang harus dikurangi, dan tombol simpan nonaktif; teks tidak dipotong; rapi di ponsel, tablet, dan desktop | E2, E4        |
|       |                                                  | AC-2.2: penolakan panjang teks dari server tampil sebagai kalimat Indonesia berisi nama kolom dan batas; kolom tak dikenal tidak menampilkan nama teknis                                                        | E2            |

## 2. User flow

Lihat diagram di [README](README.md) §3. Tidak ada layar baru.

## 3. Wireframe per state

```text
Deskripsi
┌──────────────────────────────────────────────┐
│ ### Diagram Skenario Uji …                   │
└──────────────────────────────────────────────┘
                          6.161 / 20.000 karakter      ← normal
Teks melebihi batas 20.000 karakter.
                20.001 / 20.000 karakter · kurangi 1   ← di atas batas, Simpan nonaktif
```

| Editor                          | Komponen                                               |
| ------------------------------- | ------------------------------------------------------ |
| Form detail Feature/Subtask     | `TaskDetailOverviewTab` (`Textarea`, `RichTextEditor`) |
| Ide awal di tahap Plan          | `FeaturePlanSummary` (`RichTextEditor`)                |
| Buat Subtask                    | `CreateSubtaskModal` (`Textarea`)                      |
| Deskripsi di daftar Subtask     | `SubtaskDescriptionEditor` (`Textarea`)                |
| Mermaid Studio dari form detail | `PrdDiagramStudioModal` (`maxLength`)                  |

Komponen baru: atom `CharacterCount`, dipakai `Textarea` dan `RichTextEditor` lewat prop
`characterLimit`. `maxLength` bawaan browser tidak dipakai karena memotong teks tempelan diam-diam.
