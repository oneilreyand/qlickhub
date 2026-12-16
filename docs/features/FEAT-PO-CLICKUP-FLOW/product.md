# FEAT-PO-CLICKUP-FLOW — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh Owner (2026-12-16)
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, UI-003, UI-004, UI-005, SDLC-001, FLOW-002, FLOW-004, DOMAIN-005, RELEASE-001, RELEASE-002

## 1. Tujuan dan pengguna

Memberi Product Owner (`po`), Owner/Admin (`owner`, `admin`), serta pembaca lintas peran (`dev`, `qa`) tampilan kerja bergaya ClickUp yang cepat dan kontekstual di halaman Feature Detail, Task Hub, dan Detail Subtask dengan tetap memakai token warna asli Qlick Hub (`#FFFFFF`, `#FBFCF7`, `#B1E743`, `#141413`) serta mode Light/Dark.

## 2. Requirement dan Acceptance Criteria

| Req ID   | Requirement                                                                          | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                                                                              | Role      | Bukti minimum (E-level)                        |
| -------- | ------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------- |
| REQ-PO-1 | Properties Bar inline di halaman Feature Detail                                      | AC-1.1 | Given halaman `/work/features/:id`, When Planner (`owner/admin/po`) mengubah Status, Prioritas, Jadwal, atau Folder lewat Properties Bar, Then `PATCH /tasks/:id` dipanggil & error 409 (`DOMAIN-005`) ditangani aman tanpa crash; non-Planner melihat badge read-only. | PO / Dev  | E2 — Vitest component/page test + typecheck    |
| REQ-PO-1 | Sticky Context Rail 3 tab (Rilis & Gate, Diskusi, Aktivitas & Bug) & Stepper ringkas | AC-1.2 | Given root Feature di `/work/features/:id`, When halaman dibuka (termasuk `?fokus=rilis`), Then `FeatureContextRail` menampilkan tab Rilis & Gate (`ReleaseAssurancePanel` untuk Planner), Diskusi, dan Aktivitas & Bug di samping kanvas utama.                        | PO        | E2 — Vitest `FeatureDetailPage` & rail test    |
| REQ-PO-1 | Responsivitas, Light/Dark, dan 5 UI States                                           | AC-1.3 | Given komponen Phase 1, When diperiksa pada Phone/Tablet/Desktop serta Light/Dark, Then `npm run theme:check`, `npm run validate`, dan `npm run build:web` lulus tanpa overflow horizontal.                                                                             | QA / Dev  | E2/E4 — `theme:check`, `validate`, `build:web` |
| REQ-PO-2 | Unified Tahap Task (Mini Charts, Subtask Table + Lampiran, Hero Gantt)               | AC-2.1 | Given tahap `Task` di halaman Feature, When PO membuka Daftar/Timeline/Handoff, Then mini grafik progres, tabel subtask, dan Gantt fokus jadwal tampil tanpa `< Kembali ke ringkasan`.                                                                                  | PO / QA   | E2 — planned Phase 2                           |
| REQ-PO-3 | ClickUp Doc Tahap Plan & Unified PRD dengan Gambar, Grafik & Tabel                   | AC-3.1 | Given tahap `Plan` & `PRD`, When PO menyunting/meninjau, Then brief, 2-kolom scope, diagram Mermaid, grafik metrik, galeri gambar, dan matriks Requirement/AC tampil terpadu.                                                                                           | PO        | E2 — planned Phase 3                           |
| REQ-PO-4 | Task Hub List (nested subtasks, Group by, quick-add), Kanban & Jadwal Gantt          | AC-4.1 | Given `/work?tab=tasks`, When PO memakai Daftar/Kanban/Jadwal, Then nested subtask, mode Feature/Subtask Kanban read-only, dan Gantt parent-child + unscheduled tray berfungsi.                                                                                         | PO        | E2 — planned Phase 4                           |
| REQ-PO-5 | Detail Subtask Dev & QA, Beranda PO, PO Inbox & Quick Modals/Command Palette         | AC-5.1 | Given `/work/subtasks/:id`, `/work?tab=overview`, dan `/my-tasks`, When pengguna membuka detail, Then properties grid, checklist/tabel test case, grafik, dan antrean terstruktur tampil sesuai izin role.                                                              | PO/Dev/QA | E2 — planned Phase 5                           |

## 3. User flow

```mermaid
flowchart TD
    F["Layar: /work/features/:featureId"] -->|Edit properti inline (Planner)| PATCH["PATCH /tasks/:id"]
    PATCH -->|200 OK| Reload["Muat ulang Feature & Readiness"]
    PATCH -->|409 Jadwal konflik DOMAIN-005| Err["Tampil pesan error tanpa kehilangan konteks"]
    F -->|Klik tab Rail: Rilis & Gate / Diskusi / Aktivitas & Bug| Rail["Konten Rail berganti tanpa pindah halaman"]
    F -->|Query ?fokus=rilis| Release["Rail otomatis aktif pada Rilis & Gate"]
```

| Langkah | Layar / route               | Aksi user                                      | Respons sistem                                                  | AC terkait     |
| ------- | --------------------------- | ---------------------------------------------- | --------------------------------------------------------------- | -------------- |
| 1       | `/work/features/:featureId` | Buka halaman Feature                           | Render header, `FeaturePropertiesBar`, stepper, kanvas, rail    | AC-1.1, AC-1.2 |
| 2       | `/work/features/:featureId` | Ubah prioritas / status / jadwal / folder (PO) | Simpan ke backend dan perbarui state + snackbar                 | AC-1.1         |
| 3       | `/work/features/:featureId` | Pindah tab Rail atau buka `?fokus=rilis`       | Tampilkan `ReleaseAssurancePanel` / `Diskusi` / `Aktivitas/Bug` | AC-1.2         |

## 4. Wireframe per state

### Layar Phase 1: Feature Detail Split-View — route `/work/features/:featureId`

| State                 | Wireframe / link                               | Catatan                                                                   |
| --------------------- | ---------------------------------------------- | ------------------------------------------------------------------------- |
| Default (berisi data) | Desktop 2 kolom (Main + 320px Sticky Rail)     | Lihat wireframe ASCII di bawah                                            |
| Loading               | Skeleton pada page, readiness pill, & rail     | Menggunakan atom `Skeleton`                                               |
| Empty                 | Pesan kosong kontekstual per tab rail          | Memakai `EmptyState` atau pesan existing tanpa crash                      |
| Error                 | Alert pesan kesalahan + tombol `Coba lagi`     | Error simpan `PATCH` tampil di banner Properties Bar                      |
| Disabled              | Kontrol nonaktif saat request `isSaving` aktif | Mencegah double submit                                                    |
| Permission-denied     | Non-Planner melihat badge read-only            | `ReleaseAssurancePanel` disembunyikan untuk role di luar `owner/admin/po` |

```text
Desktop (>=1024px):
┌────────────────────────────────────────────────────────────────────────────┐
│ < Task Hub / Folder                                      [Aktivitas] [...] │
│ FEATURE · Title Feature                                                    │
│ [● Status ▾] [🔥 Prioritas ▾] [📅 12–26 Feb ▾] [📁 Folder ▾] [Siap Rilis] │
├────────────────────────────────────────────────────┬───────────────────────┤
│ (✓) Plan  |  (2) PRD  |  (●) Task  |  (4) Apply    │ [Rilis|Diskusi|Akt]   │
│ ────────────────────────────────────────────────── │ ───────────────────── │
│ Main Canvas (Plan / PRD / Task / Apply)            │ ReleaseAssurancePanel │
│                                                    │ / Diskusi / Bug+Akt   │
└────────────────────────────────────────────────────┴───────────────────────┘
```

| Breakpoint | Perbedaan layout                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------- |
| Phone      | Sidebar menjadi drawer; Properties Bar membungkus rapi (`min-h-[44px]`); Rail tampil di bawah main |
| Tablet     | Properties Bar wrap rapi; grid 1 kolom atau 2 kolom proporsional tanpa overlap aksi                |
| Desktop    | Sidebar tetap (`240px`) + Split-View (`minmax(0,1fr)` main + `320px` sticky right rail)            |

### Komponen Atomic

| Kebutuhan                       | Komponen dipakai ulang (`apps/web/src/components/ui`)                                                            | Komponen baru & alasan                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Badge status, readiness, picker | `Button`, `Badge`, `Select`, `TaskStatusBadge`, `ReleaseReadinessSignal`, `DateRangePicker`, `Alert`, `Skeleton` | `FeaturePropertiesBar` (organisma bar properti inline di header Feature)                              |
| Sticky right rail 3 tab         | `ReleaseAssurancePanel`, `TaskCommentBox`, `HandoffTimeline`, `BugExperiencePanel`, `TaskDetailActivityTab`      | `FeatureContextRail` (organisma rail kontekstual 3 tab agar PO tetap melihat Rilis/Diskusi/Aktivitas) |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Phase 2–5 akan dikerjakan pada phase terpisah setelah Phase 1 terverifikasi.
- Tidak menambah endpoint baru atau mengubah schema database pada Phase 1.

## 7. Unknown yang tersisa

| Pertanyaan                                      | Memengaruhi AC | Status                                                                                     |
| ----------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------ |
| Verifikasi visual runtime pasca-merge di target | AC-1.3         | Diputuskan (verifikasi lokal E2 + review viewport di Phase 1, E4 runtime setelah PR merge) |
