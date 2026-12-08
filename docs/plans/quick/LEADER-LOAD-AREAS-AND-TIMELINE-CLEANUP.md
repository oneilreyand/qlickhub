# QUICK — LEADER-LOAD-AREAS-AND-TIMELINE-CLEANUP Area beban tim hanya yang berisi; hapus Timeline Kapasitas Tim yang tidak dipakai

**Status:** Selesai
**WRA:** 3/16 — lapisan 2 (API leader `teamLoad.ts`, web), validasi 1 (integration PostgreSQL + suite web).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala:
  - **U4** — panel "Beban tim" di Ikhtisar Leader Hub menampilkan area Product Owner dengan 0% walau PO tidak membawa kerjaan; desain 02 hanya menampilkan area delivery.
  - **T4** — komponen `TeamCapacityTimeline` (dan `capacityService.getTeamTimeline`) tidak dipakai halaman mana pun sejak halaman Laporan dihapus (LEADER-PIPELINE-HUB P2, keputusan Owner 2026-11-18).
- Bukti: perbandingan aplikasi dengan desain 2026-11-30 (dokumen keputusan Owner, baris U4 dan T4); `grep` hanya menemukan pemakaian di file komponen itu sendiri, test-nya, dan re-export `features/reports/index.ts`.
- Penyebab: `getLeaderTeamLoad` hanya menyaring Owner/Admin tanpa kerjaan; PO selalu masuk. Komponen lama tertinggal saat halaman Laporan dihapus.

## Perubahan

- File/path: `apps/api/src/modules/leader/teamLoad.ts`, `apps/api/src/modules/leader/__tests__/leaderTeamLoadApiIntegration.test.ts`; hapus `apps/web/src/components/ui/organisms/TeamCapacityTimeline.tsx` dan test-nya; `apps/web/src/features/reports/index.ts`; `apps/web/src/lib/api/capacityService.ts` dan test-nya; Quick Card ini.
- Bukan scope: endpoint backend `GET /v1/workspaces/:id/capacity/timeline` dan contract-nya tetap ada; isi tab Beban kerja baru (P8).

## Acceptance Criteria → bukti

| AC                                                                                                   | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                |
| ---------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| AC-1 Product Owner tanpa kerjaan di minggu itu tidak muncul di beban tim; area delivery tetap tampil | E3                              | `leaderTeamLoadApiIntegration.test.ts` (PO `idlepo` di Workspace A) |
| AC-2 `TeamCapacityTimeline` dan `getTeamTimeline` hilang tanpa merusak pemakai lain                  | E2                              | `tsc --noEmit` web; suite web penuh                                 |
| AC-3 Tidak ada regresi Leader Hub                                                                    | E3                              | `node --test dist/modules/leader/__tests__/*.test.js`               |

## Approval Window

- Task / baseline: LEADER-LOAD-AREAS-AND-TIMELINE-CLEANUP @ `main` `b01f131` (PR #155)
- Path yang diizinkan: daftar pada bagian Perubahan
- Urutan aksi: edit → test → commit → patch ke worktree Owner → Owner push → PR → merge (Tier 1, tanpa migrasi)
- Masa berlaku dan stop condition: sampai PR dibuat; berhenti bila perlu mengubah contract, otorisasi, atau data

**Disetujui:** reyand (Owner), 2026-12-01, pilihan "Hanya area berisi" (U4) dan "T1, T2, T4" pada dokumen keputusan Owner.

## Hasil

- `node --test dist/modules/leader/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 33/0/0.
- `npx vitest run` (apps/web) — 0 — 928/0/0 (155 file; 9 test TeamCapacityTimeline/getTeamTimeline ikut dihapus).
- `tsc --noEmit` web dan API — 0; `npm run docs:check` — lulus.
- PR dan tier: Tier 1, tanpa migrasi.
- Gap: tidak ada.
