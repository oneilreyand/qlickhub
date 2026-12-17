# FEAT-PO-CLICKUP-FLOW — Phase 5: Detail Subtask Dev & QA, Beranda PO, PO Inbox & Command Palette `⌘K`

**Status:** Selesai — Merged ke `main` (PR #211, commit `ac6e681f`)
**Branch:** `feat/po-clickup-p5-subtask-home-cmd` (merged via PR #211)
**Target AC:** `AC-5.1` (`REQ-PO-5`)
**Applicable Policy IDs:** UI-001, UI-002, UI-003, UI-004, UI-005, AUTH-002, AUTH-008, AUTH-009, DOMAIN-005, DATA-001, SDLC-001, SDLC-002, AI-020

## 1. Perubahan yang diimplementasikan

1. **Detail Subtask Developer (`SubtaskWorkView`)**
   - Menambahkan **2-card highlight summary** (`Area`, `Cek Mandiri`) + baris properti `Effort` (`EFFORT_LABELS`), badge prioritas, dan sticky panel kanan (`lg:sticky lg:top-24`).
   - Menambahkan **ProgressBar** progres checklist "Selesai jika" tepat di bawah header kartu kriteria (`checkedCount / criteria.length`).
2. **Detail Subtask QA (`QaSubtaskWorkView`)**
   - Menambahkan **Ringkasan progres pengujian** (`Lulus`, `Gagal`, `Terblokir`, `Belum diuji` + `ProgressBar` pass rate) di atas daftar Test Case.
   - Menjadikan panel kanan `<aside aria-label="Status uji">` sticky (`lg:sticky lg:top-24`) tanpa mengubah kontrol eksekusi QA maupun mode read-only non-QA (`AUTH-009`).
3. **Beranda PO (`OverviewStoreDashboard`)**
   - Menambahkan seksi **Feature Prioritas Aktif** di bawah grid analitik untuk menampilkan hingga 6 Feature aktif teratas (diurutkan berdasarkan prioritas & tenggat terdekat), lengkap dengan `TaskStatusBadge`, badge prioritas, indikator lewat tenggat, tautan langsung ke `/work/features/:id`, dan progress bar subtask persisten.
   - Tetap menjaga 1 shortcut `<Link to="/my-tasks">Tugas Saya</Link>` sesuai kebijakan `UX-OWNER-NAV`.
4. **PO Inbox (`RoleAwareWorkQueuePanel`)**
   - Menambahkan **Filter cepat jenis pekerjaan** (`role="group"` dengan tombol `aria-pressed`) untuk loncat 1 klik antar bucket aktif (`Semua`, `Keputusan Rilis`, `Pekerjaan Requirement`, `Pekerjaan Timeline`, `Menunggu Orang Lain`, dll.) sambil mempertahankan tampilan workbench langsung tanpa tab switcher (`ADR-035`).
5. **Global Command Palette `⌘K` (`CommandPaletteModal`, `Header`, `AppLayout`)**
   - Menambahkan `CommandPaletteModal` dengan pencarian real-time untuk rute navigasi sesuai peran (`ADR-049` untuk `support`), Feature aktif yang sudah dimuat di workspace, serta dukungan keyboard `ArrowUp` / `ArrowDown` / `Enter` / `Escape`.
   - Menambahkan tombol `Cari Cepat (⌘K)` di `Header` dan listener shortcut global `⌘K` / `Ctrl+K` di `AppLayout` (mengabaikan shortcut saat fokus di dalam `input`, `textarea`, `select`, atau editor rich-text agar `Ctrl+K` sisip tautan di `RichTextEditor` tetap bekerja).
6. **Follow-up Compact Rail Diskusi (`TaskCommentBox` mode `compact`, `TaskDetailDrawer`)**
   - Menambahkan prop `compact` pada `TaskCommentBox` (`variant="stream"`) dan membungkus `HandoffTimeline` pada panel kanan `320px` agar textarea tampil lebar penuh dengan 1 baris bar aksi terpadu (`@channel`, `Gambar`, `Video`, `Kirim`) tanpa terpotong.

## 2. File berubah (Tier 1)

- `apps/web/src/components/ui/molecules/CommandPaletteModal.tsx` (baru)
- `apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx`
- `apps/web/src/components/ui/organisms/myTasks/QaSubtaskWorkView.tsx`
- `apps/web/src/components/ui/organisms/OverviewStoreDashboard.tsx`
- `apps/web/src/components/ui/organisms/myTasks/RoleAwareWorkQueuePanel.tsx`
- `apps/web/src/components/layout/Header.tsx`
- `apps/web/src/components/layout/AppLayout.tsx`
- Unit tests baru/diperluas: `CommandPaletteModal.test.tsx`, `OverviewStoreDashboard.test.tsx`, `RoleAwareWorkQueuePanel.test.tsx`, `SubtaskWorkPage.test.tsx`, `QaSubtaskWorkPage.test.tsx`, `Header.test.tsx`, `AppLayout.test.tsx`
- Dokumentasi SDLC & UI: `docs/3_UI_ATOMIC_DESIGN_SYSTEM.md`, `TODO.md`, `docs/features/FEAT-PO-CLICKUP-FLOW/{README.md,breakdown.md,testing.md,release.md,phases/PHASE-05.md}`
