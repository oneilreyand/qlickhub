# OWNER-ONLY-ADMIN-ROLE — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner melalui chat, 2026-12-15 ("ok jalankan dengan rekomendasimu", D1 = b) dan 2026-12-16 (jawaban: memberi dan menghapus Admin juga khusus Owner)
**Applicable Policy IDs:** SDLC-001, AUTH-002

## 1. Masalah

Admin bisa mengubah peran Admin lain dan memberi peran Admin kepada siapa pun, sehingga Admin bisa
saling menurunkan dan Admin baru tidak bisa diubah oleh Admin yang mengangkatnya.

## 2. Bukti masalah

- [UX-POLISH-AUDIT](../../plans/UX_POLISH_AUDIT_PLAN.md) F11.
- `apps/api/src/modules/workspaces/internal/workspaceMembership.ts` `updateMemberRole` hanya melindungi
  Owner dan peran `owner`; route `PATCH /workspaces/:id/members/:userId` mengizinkan Owner dan Admin.
- `applyMemberAssignments` (undangan, template, impor CSV) menerima peran `admin` dari Admin.
- Penghapusan Admin oleh Admin dan batas waktu akses Admin oleh Admin sudah ditolak (`removeWorkspaceMember`,
  `memberExpiry.ts`).

## 3. Siapa yang terdampak

Owner dan Admin Workspace. PO, Developer, QA, dan Support tidak berubah.

## 4. Bila tidak dikerjakan

Admin dapat mengambil alih pengelolaan anggota dari Admin lain tanpa keputusan Owner.

## 5. Metrik sukses

Setiap jalur yang memberi, mengubah, atau menghapus Admin oleh non-Owner ditolak `403` dan dibuktikan
test integrasi PostgreSQL yang gagal sebelum perubahan.

## 6. Unknown

Tidak ada; cakupan dijawab Owner 2026-12-16.
