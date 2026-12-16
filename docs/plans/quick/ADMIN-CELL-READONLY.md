# QUICK — ADMIN-CELL-READONLY Sel Admin di Tim & Akses baca saja bagi Admin

**Status:** Selesai
**WRA:** 1/16 — satu komponen frontend (1); tanpa API, kontrak, data, atau otorisasi (0; aturannya sudah ditegakkan server lewat AUTH-018).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: setelah [OWNER-ONLY-ADMIN-ROLE](../../features/OWNER-ONLY-ADMIN-ROLE/README.md), sel Admin lain di tabel Tim & Akses masih tampil sebagai tombol bagi Admin; dialognya baru menjelaskan bahwa hanya Owner yang bisa mengubah.
- Bukti: `organisms/MemberAccessMatrix.tsx` `readOnly` hanya untuk Workspace diarsipkan, Owner, dan diri sendiri.
- Penyebab: aturan AUTH-018 belum diterapkan di tabel.

## Perubahan

- File/path: `apps/web/src/components/ui/organisms/MemberAccessMatrix.tsx`; test `__tests__/MemberAccessMatrix.test.tsx` (baru); E2E `owner-only-admin-role.spec.ts` (Admin tidak lagi bisa membuka sel Admin lain); kartu ini.
- Isi: bagi aktor yang hanya Admin di Workspace itu, sel Admin lain tampil sebagai teks (tooltip "Hanya Owner Workspace yang bisa mengubah Admin"); catatan kaki tabel menambahkan "Admin hanya bisa diubah oleh Owner Workspace." Owner tidak berubah.
- Bukan scope: aturan server (sudah ada).

Policy: `AUTH-002`, `AUTH-018`, `UI-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                               | Bukti (E-level) | Perintah / observasi                                           |
| -------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------- |
| AC-1: Admin tidak melihat sel Admin lain sebagai tombol; Owner tetap melihatnya. | E2, E4          | `MemberAccessMatrix.test.tsx`; `owner-only-admin-role.spec.ts` |
| AC-2: suite web dan docs governance lulus.                                       | E2              | `vitest`, `docs:check`                                         |

## Approval Window

- Task / baseline: ADMIN-CELL-READONLY @ 9c225be8
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-16 — "ok coba cek dan pastikan 2 point tersebut".

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.040 lulus (termasuk `MemberAccessMatrix.test.tsx` 2/2).
- E2E Playwright `owner-only-admin-role.spec.ts` (desktop + iPhone 13) — exit 0 — 2/2 lulus: sebagai Admin, sel Admin lain tanpa tombol dan bertooltip; sel QA tanpa opsi Admin; Owner tetap bisa mengubah Admin.
- Cek visual: screenshot desktop 1280.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
