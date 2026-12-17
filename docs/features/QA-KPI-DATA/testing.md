# QA-KPI-DATA — Tahap 5: Test & Review

**Status:** Belum mulai
**Gerbang:** G5 — verifier independen atau CI yang mencakup seluruh AC
**Applicable Policy IDs:** AI-003, AI-004, AI-008, AI-010, TEST-001, DOC-005, QA-012, RELEASE-005, AI-021

Level bukti mengikuti `docs/4_AGENT_DEV_GUIDELINES.md` §2A.C: E0 klaim · E1 inspeksi · E2 dieksekusi ·
E3 persisten (PostgreSQL) · E4 runtime/UAT.

## 1. Matriks AC → bukti

| AC         | Phase | Bukti dibutuhkan | Bukti tercapai | Unit/UI | API/PostgreSQL | UAT/runtime | Status      |
| ---------- | ----- | ---------------- | -------------- | ------- | -------------- | ----------- | ----------- |
| AC-1.1–1.2 | KD-P1 | E3 + E2          | —              | —       | —              | —           | Belum mulai |
| AC-2.1–2.3 | KD-P1 | E3               | —              | —       | —              | —           | Belum mulai |
| AC-3.1     | KD-P1 | E2 + E3 regresi  | —              | —       | —              | —           | Belum mulai |
| AC-4.1–4.3 | KD-P2 | E3               | —              | —       | —              | —           | Belum mulai |
| AC-5.1–5.3 | KD-P2 | E3               | —              | —       | —              | —           | Belum mulai |
| AC-6.1–6.7 | KD-P3 | E3 + E4          | —              | —       | —              | —           | Belum mulai |
| AC-7.1–7.2 | semua | E3 + E2          | —              | —       | —              | —           | Belum mulai |

## 2. Outcome pemeriksaan

| Perintah / observasi | Environment | Exit code | Pass / fail / skip / warn | AC  | Outcome | Tindak lanjut |
| -------------------- | ----------- | --------- | ------------------------- | --- | ------- | ------------- |

Kegagalan tidak dihapus dari tabel. Tindak lanjut: perbaiki & ulang, Bug, re-plan, atau Blocked.

## 3. Bukti UI (bila UI berubah)

| Layar / state | Phone | Tablet | Desktop | Keyboard & a11y | Link screenshot |
| ------------- | ----- | ------ | ------- | --------------- | --------------- |

## 4. Quality review (AI-010)

| Dimensi                     | Metode & scope | Temuan | Status |
| --------------------------- | -------------- | ------ | ------ |
| Reuse / DRY                 |                |        |        |
| Duplikasi / tumpang tindih  |                |        |        |
| Kode usang / tidak terpakai |                |        |        |
| Boundary & best practice    |                |        |        |
| Bukti regresi               |                |        |        |

## 5. Hasil verifier

| Phase | Verifier (bukan pelaksana) | Bukti primer yang dicek ulang | Hasil | AC terdampak / gap |
| ----- | -------------------------- | ----------------------------- | ----- | ------------------ |

Gap yang diterima harus disetujui eksplisit dan dicatat di [release.md](release.md).
