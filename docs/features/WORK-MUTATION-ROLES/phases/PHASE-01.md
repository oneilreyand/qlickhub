# WORK-MUTATION-ROLES — Tahap 4: Build Phase 01 — Aturan perubahan

**Status:** Disetujui
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-1–AC-10
**Applicable Policy IDs:** AI-009, AI-013, AI-014, AUTH-003, AUTH-021, AUTH-022, FLOW-014

## 1. Approval Window

| Item                             | Isi                                                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Task ID                          | WORK-MUTATION-ROLES P1                                                                                           |
| Branch / baseline commit         | salinan terpisah `fix/work-mutation-roles` @ `27b8d4c6`                                                          |
| File/path yang diizinkan         | Draf ADR, policy, test, dan kode untuk K9, K12, K13, dan temuan di [problem.md](../problem.md)                   |
| Urutan aksi yang diizinkan       | edit → test di salinan terpisah; lalu push dan PR draf; tanpa merge dan tanpa Production                         |
| Pemeriksaan yang akan dijalankan | typecheck, lint, suite API di PostgreSQL, suite web, E2E, docs:check, docs:completeness                          |
| Risiko & recovery                | QA atau PO tertahan bila Subtask QA belum diberikan; recovery: revert commit                                     |
| Masa berlaku                     | sampai PR draf dibuka                                                                                            |
| Disetujui                        | Owner melalui chat, 2026-12-31: draf, lalu pilihan pelaksana, push, dan PR draf. Merge dan rilis belum disetujui |

## 2. Log perubahan

Lihat [breakdown](../breakdown.md) §2.

## 3. Pemeriksaan yang dijalankan

Lihat [testing.md](../testing.md).

## 4. Deviasi dari rencana

| Deviasi                                                   | Alasan                                                      | Masih dalam scope?     | Persetujuan baru?    |
| --------------------------------------------------------- | ----------------------------------------------------------- | ---------------------- | -------------------- |
| Pengingat harian ke PO ikut dibatasi (AC-10)              | QA di luar Feature bisa menghabiskan jatah satu kali sehari | Ya, celah yang sama    | Ditinjau Owner di PR |
| Architecture tentang pembaca diskusi diselaraskan ADR-062 | Kalimatnya masih menulis aturan lama                        | Perbaikan dokumen saja | Tidak                |
