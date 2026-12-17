# ADR-054 — QA KPI work data, product Releases, and no KPI figures from agents

- **Status:** Accepted — G2/G3 QA-KPI-DATA disetujui Owner 2026-12-17 ("Setuju, mulai KD-P1"); SSoT: `QA-012`, `RELEASE-005`, `AI-021`
- **Date:** 2026-12-17
- **Decision owner:** Owner (reyand); D1–D9 di [solution.md](../features/QA-KPI-DATA/solution.md)
- **Feature:** [QA-KPI-DATA](../features/QA-KPI-DATA/README.md)

## Context

KPI QA 2027 dihitung di Google Sheets dari dokumen kerja per fitur dan per rilis produk. qlickHub sudah
menyimpan sebagian besar data kerja QA, tetapi tidak punya risiko kritis TC, scope bug, data tindak lanjut
bug produksi, tanggal PRD oleh QA, dan rilis per produk (hanya keputusan rilis per Feature). Owner juga
menetapkan bahwa agent tidak boleh menulis angka KPI.

## Decision

1. **Field kerja (QA-012):** `test_cases.critical_risk`; `bugs.scope` wajib untuk bug baru QA/Owner/Admin
   dan saat triase `accept`; field bug produksi (`escape_cause`, catatan, TC tindak lanjut, user terdampak)
   wajib sebelum bug `production`/`user_ticket` menjadi `verified`.
2. **Severity:** nilai tersimpan tetap; label Critical/Major/Minor/Trivial untuk `critical/high/medium/low`.
3. **Tanggal PRD:** dicatat server saat QA menekan aksi; tidak ada input tanggal kecuali koreksi Owner/Admin
   dengan alasan yang tercatat.
4. **Rilis (RELEASE-005):** entitas `releases` per Workspace (1 Workspace = 1 produk) berisi banyak Feature
   yang sudah punya keputusan rilis disetujui. Go/No-Go oleh QA koordinator, persetujuan oleh PO/Owner/Admin,
   tanggal rilis aktual oleh QA koordinator/Owner/Admin — boleh tanpa Go/No-Go agar ketidakpatuhan terlihat.
   Gate dihitung saat dibaca, tidak disimpan. Keputusan rilis per Feature (RELEASE-002) tetap.
5. **Agent tidak menulis angka KPI (AI-021):** tidak ada tool atau input untuk angka KPI, Go/No-Go,
   persetujuan, tanggal rilis, atau koreksi tanggal PRD. Agent boleh mengisi field kerja dengan hak akun
   yang login (ADR-052); tes kontrak menjaga daftar field terlarang.

## Alternatives and consequences

KPI per Feature tanpa entitas Rilis ditolak (Q1/Q3/Q4 tidak sesuai definisi). Ganti enum severity ditolak
(snapshot readiness tersimpan). Tanggal PRD bebas ditolak (dapat diatur agar G1 lulus). Konsekuensi: tiga
migrasi aditif, modul `releases` baru yang kelak dipakai F4 dan SIMPLE-UI P8b, dan bug produksi lama perlu
dilengkapi sebelum bisa `verified`.
