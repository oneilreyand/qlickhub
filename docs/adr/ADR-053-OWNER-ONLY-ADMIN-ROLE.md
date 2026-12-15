# ADR-053: Only the Workspace Owner grants, changes, or removes the Admin role

**Status:** Accepted (Owner, 2026-12-16)
**Feature:** [OWNER-ONLY-ADMIN-ROLE](../features/OWNER-ONLY-ADMIN-ROLE/README.md)
**Applicable Policy IDs:** AUTH-002, AUTH-018

## Context

Owner dan Admin sama-sama boleh mengelola anggota Workspace. Server sudah menolak Admin yang
menghapus Admin lain atau memberi Admin lain batas waktu akses, tetapi Admin masih bisa mengubah
peran Admin lain (misalnya menurunkannya menjadi QA) dan memberi peran Admin lewat ubah peran,
undangan, atau impor CSV. Akibatnya Admin bisa saling menurunkan, dan Admin yang mengangkat Admin
baru tidak bisa lagi mengubah orang itu. Temuan F11 di [UX-POLISH-AUDIT](../plans/UX_POLISH_AUDIT_PLAN.md).

## Decision

1. Hanya anggota berperan Owner di Workspace itu yang boleh memberi peran Admin, mengubah peran
   seorang Admin, atau menghapus seorang Admin (keputusan D1 = b, plus dua pertanyaan lanjutan
   dijawab Owner 2026-12-16: memberi Admin dan menghapus Admin juga khusus Owner).
2. Aturan ditegakkan di server pada semua jalur: `PATCH /workspaces/:id/members/:userId`,
   `POST /workspaces/:id/members` (termasuk penugasan multi-Workspace dan template), dan
   `POST /me/member-access/import`. Penolakan memakai `403` dengan pesan Indonesia.
3. Pratinjau impor CSV menandai baris Admin tidak valid bagi Admin; commit tetap menolaknya di server.
4. UI tidak menawarkan peran Admin dan menampilkan Admin sebagai baca saja bagi aktor yang hanya
   Admin; ini kenyamanan, bukan otorisasi (AUTH-002).

## Consequences

- Admin yang perlu Admin baru harus meminta Owner. Owner Workspace selalu ada (kepemilikan dipindah,
  bukan dihapus), jadi selalu ada yang bisa mengelola Admin.
- Tidak ada migrasi; data peran yang sudah ada tidak berubah.
- Aturan ini per Workspace: Admin yang menjadi Owner di Workspace lain tetap bisa mengelola Admin di
  Workspace miliknya.
