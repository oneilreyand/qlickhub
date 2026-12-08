# BUG-SOURCES — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh PO/Owner
**Applicable Policy IDs:** SDLC-001, AUTH-013, DATA-005

Bagian dari program [BUG-INTAKE-SLA](../../plans/BUG_INTAKE_SLA_PROGRAM_PLAN.md) (masalah P1, P5). G0
program disetujui Owner 2026-12-01.

## 1. Masalah

Bug hanya bisa dicatat Owner, Admin, atau QA, dan selalu harus terkait Requirement. Bug yang ditemukan
Developer saat bekerja, atau yang dilaporkan dari production, tidak punya tempat yang jelas: tidak ada
penanda asal bug dan tidak ada langkah triase sebelum bug masuk antrean perbaikan. Karena itu temuan
hilang di chat dan tidak ada laporan yang membedakan sumber bug.

## 2. Bukti masalah

| Bukti                                                                           | Sumber                                                                         | Level |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----- |
| `POST /workspaces/:id/bugs` hanya untuk `owner`, `admin`, `qa`                  | `apps/api/src/modules/bugs/bugRoutes.ts:23-27` (`main` @ `e4dbaa4`)            | E1    |
| `featureTaskId`, `requirementId`, `assigneeId` wajib; status awal selalu `open` | `packages/contracts/src/bug.ts` `CreateBugSchema`; `bugService.ts` `createBug` | E1    |
| Tidak ada field asal bug; environment hanya `staging`/`production`              | `packages/contracts/src/bug.ts` `BugEnvironmentSchema`                         | E1    |
| Bug production + `source` direncanakan di SIMPLE-UI P8a, belum mulai            | `docs/features/SIMPLE-UI-DELIVERY-FLOW/breakdown.md` P8a                       | E1    |
| Developer mencatat temuannya di luar qlickHub                                   | Pernyataan Owner, program BUG-INTAKE-SLA §2 P1                                 | E0    |

## 3. Siapa yang terdampak

| Role                   | Situasi                                                        | Seberapa sering       | Dampak                            |
| ---------------------- | -------------------------------------------------------------- | --------------------- | --------------------------------- |
| Developer              | Menemukan bug di area lain saat mengerjakan Subtask            | Mingguan              | Tidak bisa dicatat; hilang        |
| QA                     | Menerima laporan bug lewat chat, mengetik ulang                | Mingguan              | Kerja ganda; data tidak konsisten |
| Owner / Admin / Leader | Ingin tahu bug berasal dari mana (Dev, QA staging, production) | Per laporan           | Tidak bisa dijawab                |
| PO                     | Bug production tanpa Requirement jelas tidak bisa dicatat      | Saat ada laporan user | Perbaikan tidak terlacak ke rilis |

## 4. Bila tidak dikerjakan

Temuan Developer dan bug production tetap tercecer; USER-TICKETS ("Jadikan bug") dan laporan bug per
sumber (BUG-REPORTS) tidak bisa dibangun karena model bug tidak mengenal asal dan triase.

## 5. Metrik sukses

| Metrik                                                                                     | Baseline saat ini | Target                      | Cara mengukur                                               |
| ------------------------------------------------------------------------------------------ | ----------------- | --------------------------- | ----------------------------------------------------------- |
| Bug temuan Developer yang tercatat di qlickHub                                             | 0 (tidak bisa)    | Semua temuan pilot tercatat | `bugs.source = 'dev_finding'` per minggu di Workspace pilot |
| Bug yang keluar dari triase dengan severity, Requirement (bila wajib) dan assignee lengkap | tidak ada triase  | 100%                        | query `needs_triage` → status berikutnya                    |
| Bug dengan asal tercatat                                                                   | 0%                | 100% bug baru               | `bugs.source IS NOT NULL` untuk bug baru                    |

## 6. Batasan dan di luar scope

Tiket user dan role `support` ada di [USER-TICKETS](../USER-TICKETS/README.md); SLA di TICKET-SLA;
integrasi di TICKET-INTEGRATION; laporan di BUG-REPORTS. Alur perbaikan → retest → verifikasi yang ada
tidak berubah. Tidak ada peringkat individu.

## 7. Unknown

| Pertanyaan                                                                                                          | Mengapa penting                                     | Siapa bisa menjawab                      |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------- |
| Rujukan `release_id`: memakai `release_decisions` per Feature, atau entitas rilis dari SIMPLE-UI P7a yang belum ada | Menentukan FK dan isi kolom rilis di bug production | PO/Owner saat G2 (rekomendasi di PRD §7) |
