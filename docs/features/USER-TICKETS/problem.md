# USER-TICKETS — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh PO/Owner
**Applicable Policy IDs:** SDLC-001, AUTH-013, DATA-005

Bagian dari program [BUG-INTAKE-SLA](../../plans/BUG_INTAKE_SLA_PROGRAM_PLAN.md) (masalah P2, P4). G0
program disetujui Owner 2026-12-01.

## 1. Masalah

Laporan masalah dari pengguna akhir tidak punya tempat di qlickHub. CS meneruskannya lewat chat, QA
mengetik ulang sebagai bug bila Requirement-nya diketahui, dan hubungan laporan → bug → perbaikan →
rilis tidak terlacak. User tidak mendapat kabar yang konsisten dan duplikat laporan tidak terlihat.

## 2. Bukti masalah

| Bukti                                                                                         | Sumber                                                                                                                 | Level |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----- |
| Tidak ada model, kontrak, atau UI tiket                                                       | pencarian `ticket`/`tiket` di `apps/api/src`, `apps/web/src`, `packages/contracts/src` (`main` @ `e4dbaa4`): tidak ada | E1    |
| Role Workspace hanya `owner`, `admin`, `po`, `dev`, `qa`                                      | `packages/contracts/src/workspace.ts` `WorkspaceRoleSchema`                                                            | E1    |
| Bug wajib Feature + Requirement; tiket user sering belum tahu Requirement                     | `CreateBugSchema`                                                                                                      | E1    |
| Owner menyatakan tiket masuk lewat CS/QA dan dari sistem lain, harus jadi kerjaan tim ber-SLA | Program BUG-INTAKE-SLA §0                                                                                              | E0    |

## 3. Siapa yang terdampak

| Role                   | Situasi                | Seberapa sering | Dampak                                                 |
| ---------------------- | ---------------------- | --------------- | ------------------------------------------------------ |
| CS / Support           | Menerima keluhan user  | Harian          | Tidak ada tempat mencatat; tidak tahu status perbaikan |
| QA                     | Menyaring laporan user | Harian          | Kerja ganda; duplikat tidak terlacak                   |
| Developer              | Mengerjakan perbaikan  | Mingguan        | Tidak tahu laporan user di balik bug                   |
| Owner / Admin / Leader | Memantau keluhan       | Mingguan        | Tidak ada daftar tiket terbuka dan statusnya           |

## 4. Bila tidak dikerjakan

TICKET-SLA, integrasi helpdesk, dan laporan kepatuhan SLA tidak bisa dibangun; keluhan user tetap di
luar alur kerja tim.

## 5. Metrik sukses

| Metrik                                                  | Baseline saat ini | Target                             | Cara mengukur                                                                                 |
| ------------------------------------------------------- | ----------------- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| Tiket user tercatat dengan jam masuk dan severity       | 0%                | 100% di Workspace pilot            | `support_tickets.received_at`, `severity` tidak kosong                                        |
| Tiket yang diperbaiki punya tautan ke bug terverifikasi | 0%                | 100%                               | tiket `resolved` dengan semua bug tertaut `verified` (syarat `release_id` dihapus 2026-12-13) |
| Duplikat laporan tergabung                              | tidak terukur     | semua duplikat tertaut ke satu bug | `ticket_bug_links` > 1 tiket per bug                                                          |

## 6. Batasan dan di luar scope

Portal publik user, chat dua arah dengan user, jam/target SLA (TICKET-SLA, menunggu U1), integrasi
helpdesk (TICKET-INTEGRATION, menunggu U2), laporan (BUG-REPORTS), peringkat individu.

## 7. Unknown

| Pertanyaan                                                                                                                                                                   | Mengapa penting                           | Siapa bisa menjawab       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------- |
| Data pelapor: D7 disetujui (nama, kanal, ID pelanggan; kontak hanya untuk support/QA/Owner/Admin), perlu konfirmasi kebijakan privasi perusahaan untuk menyimpan kontak (U3) | Menentukan apakah kolom kontak ikut TK-P1 | Owner + kebijakan privasi |
