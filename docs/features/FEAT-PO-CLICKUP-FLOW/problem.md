# FEAT-PO-CLICKUP-FLOW — Tahap 0: Problem Statement

**Status:** Disetujui
**Gerbang:** G0 — disetujui oleh Owner (2026-12-16)
**Applicable Policy IDs:** SDLC-001, UI-001, UI-002, UI-003, FLOW-002, RELEASE-002

## 1. Masalah

Alur Product Owner (PO) di Qlick Hub saat ini mengharuskan pengguna melompat antar-sublayar (`< Kembali ke ringkasan`), menggulir jauh ke bawah untuk mencatat Keputusan Rilis, serta memisahkan Diskusi/Aktivitas dan gambar/grafik/tabel dari kanvas kerja utama, sehingga terasa lambat dibanding ergonomi kerja bergaya ClickUp.

## 2. Bukti masalah

| Bukti                                                                                                | Sumber                                                                                    | Level |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----- |
| `ReleaseAssurancePanel` dirender paling bawah di bawah `TaskDetailDrawer` pada `FeatureDetailPage`   | `apps/web/src/pages/FeatureDetailPage.tsx` (baris 135–168)                                | E1    |
| Editor Brief & Requirement memicu subview terpisah dengan tombol `< Kembali ke ringkasan`            | `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx` (baris 1590–1599)             | E1    |
| Properti Feature (`status`, `priority`, `startDate`, `dueDate`, `folderId`) hanya tampil teks statis | `apps/web/src/components/ui/organisms/TaskDetailDrawer.tsx` (`pageMeta`, baris 1372–1378) | E1    |
| Observasi langsung screenshot aplikasi live PO pada tahap Plan, PRD, dan Task                        | 6 screenshot live dari Owner (2026-12-16)                                                 | E4    |

## 3. Siapa yang terdampak

| Role                  | Situasi                                                              | Seberapa sering | Dampak                                                              |
| --------------------- | -------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------- |
| Product Owner / Owner | Mengatur properti Feature, menyusun Plan/PRD/Task, dan memutus rilis | Setiap Feature  | Kehilangan konteks kanan-kiri dan banyak klik bolak-balik           |
| Developer & QA        | Membaca properti Feature, handoff, diskusi, dan status bug/rilis     | Harian          | Harus membuka tab terpisah untuk melihat diskusi/bug/kesiapan rilis |

## 4. Bila tidak dikerjakan

PO tetap harus berpindah layar berulang kali saat grooming dan mengambil keputusan rilis, sementara aset visual/grafik/tabel yang sudah didukung markdown Qlick Hub tidak termanfaatkan secara jelas di alur perencanaan.

## 5. Metrik sukses

| Metrik                                       | Baseline saat ini                             | Target                                                | Cara mengukur                                       |
| -------------------------------------------- | --------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------- |
| Akses edit properti Feature & panel Rilis PO | Harus klik ke tab Detail Task / scroll bawah  | 1 klik langsung di Properties Bar & Sticky Right Rail | Component test & inspeksi UI 3 viewport             |
| Kepatuhan design system & Light/Dark         | Lulus `npm run theme:check`                   | 100% lulus `theme:check`, `validate`, dan `build:web` | Output CLI `npm run validate` & `npm run build:web` |
| Regresi otorisasi planning & keputusan rilis | Ditegakkan backend + read-only non-Planner UI | 0 bypass `FLOW-002` / `DOMAIN-005` / `RELEASE-001`    | Vitest role-guard + handler error 409               |

## 6. Batasan dan di luar scope

- Tidak mengubah palet warna resmi Stitch / Light-Dark (`#FFFFFF`, `#FBFCF7`, `#B1E743`, `#141413`).
- Tidak mengubah endpoint backend, skema database, migrasi, atau aturan RBAC/state machine.
- Tidak mengaktifkan drag-and-drop mutasi status pada Kanban read-only (`AUTH-002`, `AUTH-009`).

## 7. Unknown

| Pertanyaan                                                            | Mengapa penting                                          | Siapa bisa menjawab       |
| --------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------- |
| Verifikasi visual runtime pada preview/Production setelah PR di-merge | Membuktikan layout pada environment target setelah build | Owner / QA pasca-merge PR |
