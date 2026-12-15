# QUICK — DEV-SPECIALTY-HINT Penjelasan Tugas Saya kosong untuk Developer tanpa spesialisasi

**Status:** Selesai
**WRA:** 2/16 — satu lapisan frontend (1), satu layar (Tugas Saya) memakai data anggota yang sudah dimuat (1); tanpa API, kontrak, data, atau otorisasi (0).

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

## Problem

- Gejala: Developer yang belum punya spesialisasi hanya melihat "Belum ada pekerjaan" tanpa tahu bahwa subtask terbuka tidak dicocokkan dengannya, atau siapa yang bisa mengatur spesialisasi.
- Bukti: [UX-POLISH-AUDIT](../UX_POLISH_AUDIT_PLAN.md) F13 (dikonfirmasi UXP-0). Tidak ada kata "spesialisasi" di `organisms/myTasks/*`; pencocokan subtask terbuka memakai spesialisasi Developer (ADR-038).
- Penyebab: halaman tidak memeriksa spesialisasi pengguna saat antrean kosong.

## Perubahan

- File/path: `apps/web/src/pages/MyTasksPage.tsx` (menghitung `developerWithoutSpecialty` dari daftar anggota yang sudah dimuat halaman); `components/ui/organisms/MyTasksDashboard.tsx`; `components/ui/organisms/myTasks/RoleAwareWorkQueuePanel.tsx`; test `MyTasksDashboard.test.tsx`; E2E `dev-specialty-hint.spec.ts` (baru); kartu ini.
- Isi: bila antrean kosong dan pengguna adalah Developer tanpa spesialisasi, pesan kosong menjadi: "Spesialisasi Developer Anda (Frontend, Backend, Mobile, atau Fullstack) belum diatur, jadi subtask terbuka belum bisa dicocokkan dengan Anda. Minta Owner atau Admin mengaturnya di Tim & Akses." Peran lain dan Developer berspesialisasi tetap melihat pesan sebelumnya. Penilaian menunggu daftar anggota memuat pengguna ini, jadi pesan tidak berkedip saat memuat.
- Bukan scope: pengaturan spesialisasi sendiri oleh Developer; pesan di luar antrean kosong.

Policy: `UI-001`, `QA-001`, `DOC-003`.

## Acceptance Criteria → bukti

| AC                                                                                            | Bukti (E-level) | Perintah / observasi                                               |
| --------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------ |
| AC-1: Developer tanpa spesialisasi dengan antrean kosong melihat sebab dan siapa pengaturnya. | E2, E4          | `MyTasksDashboard.test.tsx`; `dev-specialty-hint.spec.ts`          |
| AC-2: pengguna lain dengan antrean kosong tetap melihat pesan umum.                           | E2              | `MyTasksDashboard.test.tsx`                                        |
| AC-3: typecheck, lint, suite web, E2E Tugas Saya lain, dan docs governance lulus.             | E2, E4          | `tsc`, `eslint`, `vitest`, `readable-labels.spec.ts`, `docs:check` |

## Approval Window

- Task / baseline: DEV-SPECIALTY-HINT @ f067251d
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (tier 1); tanpa merge oleh agent
- Masa berlaku dan stop condition: berhenti bila perlu mengubah API, kontrak, atau otorisasi.

**Disetujui:** Owner melalui chat, 2026-12-15 — "ok jalankan dengan rekomendasimu" atas rencana UX-POLISH-AUDIT (UXP-7).

## Hasil

- `npx vitest run --shard=N/8` di `apps/web` — exit 0 — 1.034 lulus, 0 gagal, 0 skip (179 file).
- `tsc --noEmit` web — exit 0; `eslint` file yang diubah — 0 error.
- E2E Playwright (PostgreSQL 16 sekali pakai, desktop + iPhone 13) `dev-specialty-hint.spec.ts` dan `readable-labels.spec.ts` — exit 0 — 4/4 lulus.
- PR dan tier: Tier 1.
- Gap: Tidak ada.
