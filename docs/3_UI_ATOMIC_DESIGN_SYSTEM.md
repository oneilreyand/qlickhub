# 3. UI & Atomic Design System — Qlick Hub SSoT

**Status:** Active Single Source of Truth (SSoT)
**Scope:** Information Architecture, Navigation Routes, Stitch Design Tokens, Atomic Component Catalog (`apps/web/src/components/ui/`), and Accessibility Standards.

---

## 1. Arsitektur Hirarki Atomic Design

Pengembangan antarmuka di `apps/web/` mengadopsi hierarki **Atomic Design** yang terstruktur dari unit terkecil hingga halaman utuh:

```mermaid
graph BT
    subgraph AtomsLayer["1. ATOMS (Primitif & Indivisible)"]
        Button["Button / IconButton"]
        Input["Input / Textarea / Select / Checkbox"]
        Badge["Badge / Avatar / Tooltip"]
        Feedback["LoadingSpinner / ProgressBar / Skeleton / Alert"]
        Card["Card / Accordion"]
    end

    subgraph MoleculesLayer["2. MOLECULES (Pola Interaksi Kombinasi)"]
        StatusBadges["TaskStatusBadge / BugStatusBadge / ReadinessSignal"]
        FormControls["DateRangePicker / SearchInput / RichTextEditor / FormattedText"]
        Overlays["Modal / Drawer / Snackbar / Lightbox"]
        CollabWidgets["SubtaskRoleTimeline / TaskCommentBox / Breadcrumb"]
    end

    subgraph OrganismsLayer["3. ORGANISMS (Modul Fitur Kompleks)"]
        WorkHubOrg["FolderTree / TaskCollection / TaskTimelineView / TaskDetailDrawer"]
        QAOrg["QaTraceabilityMatrix / ReleaseAssurancePanel / BugExperiencePanel"]
        DesksOrg["MyTasksDashboard / QaTestingDesk / DevWorkingDesk / IntakeWizard"]
        SettingsOrg["WorkspaceMembersTable / WorkspaceTaskPolicyCard"]
    end

    subgraph TemplatesLayer["4. TEMPLATES & LAYOUTS"]
        AppLayout["AppLayout (Header + Sidebar Navy + Main Content)"]
        WorkHubTemplate["TaskHubDashboardTemplate (3-Panel Grid)"]
        AuthTemplate["AuthLayoutTemplate (Centered / Split Auth)"]
    end

    subgraph PagesLayer["5. PAGES & ROUTES"]
        WorkHubPage["/work (WorkHubPage)"]
        MyTasksPage["/my-tasks (MyTasksPage)"]
        MyWorkReportPage["/my-report (MyWorkReportPage)"]
        SettingsPage["/workspaces/settings (WorkspaceSettingsPage)"]
        GalleryPage["/components (ComponentGalleryPage)"]
    end

    AtomsLayer --> MoleculesLayer
    MoleculesLayer --> OrganismsLayer
    OrganismsLayer --> TemplatesLayer
    TemplatesLayer --> PagesLayer

    classDef atom fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef molecule fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef organism fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef template fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#581C87;
    classDef page fill:#FFE4E6,stroke:#E11D48,stroke-width:2px,color:#881337;

    class AtomsLayer,Button,Input,Badge,Feedback,Card atom;
    class MoleculesLayer,StatusBadges,FormControls,Overlays,CollabWidgets molecule;
    class OrganismsLayer,WorkHubOrg,QAOrg,DesksOrg,SettingsOrg organism;
    class TemplatesLayer,AppLayout,WorkHubTemplate,AuthTemplate template;
    class PagesLayer,WorkHubPage,MyTasksPage,ReportPage,SettingsPage,GalleryPage page;
```

---

## 2. Blueprint Tata Letak Antarmuka (3-Panel Grid Layout)

### Layout target ([ADR-035](adr/ADR-035-SIMPLIFIED-SHELL-AND-FEATURE-DETAIL-PAGE.md))

Shell dan detail berpindah bertahap ke layout di bawah melalui slice
[SIMPLE-UI-DELIVERY-FLOW](features/SIMPLE-UI-DELIVERY-FLOW/README.md). Desain acuan:
[`design/`](features/SIMPLE-UI-DELIVERY-FLOW/design/README.md) (Light, Dark, dan HP). Sampai slice
detail selesai, blueprint 3-panel di bawahnya tetap menggambarkan kode yang berjalan.

```mermaid
graph TD
    subgraph Shell["AppLayout (≥1024px)"]
        Side["Sidebar (rel 56px, melebar 240px)\nLogo · Workspace\nWorkspace ini: Beranda · Task Hub · Tugas Saya\nSemua workspace: Leader Hub · Bug & Tiket · Laporan Saya\nKelola: Tim & Akses · Pengaturan Workspace\nFolder · Profil"]
        subgraph Content["Area konten"]
            Header["Header 80px: breadcrumb · cari · aksi utama"]
            Page["Halaman: Task Hub · Detail Feature (stepper Plan · PRD · Task · Apply)\nDetail kerjaan per peran · Test Case · Rilis"]
        end
    end
    Phone["<1024px: Sidebar menjadi menu; panel kanan turun ke bawah konten"]
    Shell --> Phone
```

- Detail Feature dan detail kerjaan dibuka sebagai **halaman** di area konten; Sidebar tetap terlihat.
- Menu Sidebar dikelompokkan menurut lingkup datanya (UX-OWNER-NAV): **Workspace ini** mengikuti
  pemilih workspace, **Semua workspace** membaca seluruh workspace yang boleh dilihat, **Kelola**
  berisi orang dan pengaturan. Owner/Admin tidak melihat Beranda dan mulai dari Leader Hub; satu
  menu "Bug & Tiket" mencakup `/bugs` dan `/tickets`; Galeri Komponen hanya di build development.
- Di desktop dengan mouse, Sidebar beristirahat sebagai rel ikon 56px di **semua** halaman dan melebar
  menjadi 240px saat di-hover, saat fokus keyboard, atau saat pemilih workspace terbuka. Konten ikut
  menyempit, tidak tertutup (SIDEBAR-RAIL-CONSISTENT). Folder Task Hub dan Feature muncul saat Sidebar
  terbuka. Tombol sematkan membuatnya tetap terbuka (tersimpan per browser); layar sentuh selalu penuh.
- Gerak UI cukup CSS, 100–250ms, tanpa library: `useSlidingIndicator` untuk penanda menu/tab aktif
  dan `.card-lift` hanya untuk kartu yang bisa diklik. Semua gerak baru wajib berhenti pada
  `prefers-reduced-motion`.
- `Drawer` hanya untuk tugas kecil dan mandiri (pemilih folder di HP, form singkat).
- Warna dan tema tetap dari token Stitch dan kontrak tema (§4, ADR-034).

### Layout saat ini (digantikan bertahap)

```mermaid
graph TD
    subgraph AppShell["AppLayout Shell (apps/web/src/components/layout/)"]
        HeaderBlock["Header: Workspace Selector · Global Search · Notifications · User Profile"]

        subgraph BodyGrid["3-Panel Desktop Grid Layout (/work)"]
            LeftPanel["Panel Kiri (240px)\nFolderTree\n- Workspace Root\n- Folders (L1)\n- Subfolders (L2)\n- Quick Action Button"]
            CenterPanel["Panel Tengah (Flex-1)\nTaskCollection & Timeline\n- View Toggle (Table / Timeline / Board)\n- Filter Bar (Status, Assignee, Priority)\n- Task Rows / Feature List\n- Readiness Progress Meter"]
            RightPanel["Panel Kanan (480px / Drawer)\nTaskDetailDrawer (Full Context)\n- Overview\n- Product Brief: Context & Scope\n- Requirements & AC\n- Delivery Trace & Tests\n- Bugs & Retest\n- Activity & Discussion"]
        end

        HeaderBlock --> BodyGrid
    end

    classDef shell fill:#0B1C30,stroke:#0B1C30,color:#FFFFFF;
    classDef panelL fill:#F8FAFC,stroke:#CBD5E1,stroke-width:2px,color:#0F172A;
    classDef panelC fill:#FFFFFF,stroke:#94A3B8,stroke-width:2px,color:#0F172A;
    classDef panelR fill:#F8FAFC,stroke:#8DB4DA,stroke-width:2px,color:#0F172A;

    class HeaderBlock shell;
    class LeftPanel panelL;
    class CenterPanel panelC;
    class RightPanel panelR;
```

---

## 3. Rute Navigasi Resmi (_Application Routes_)

| Rute URL                                                  | Komponen Halaman            | Fungsi & Cakupan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :-------------------------------------------------------- | :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/work`                                                   | `WorkHubPage.tsx`           | Halaman utama: navigasi pohon folder, tabel task, filter, timeline, dan drawer detail fitur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `/projects/:projectId/tasks/:taskId`                      | `TaskDeepLinkPage.tsx`      | Tautan langsung menuju task/fitur spesifik dengan mempertahankan konteks parent. Setelah ADR-035 diterapkan, dialihkan ke halaman detail.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/my-tasks`                                               | `MyTasksPage.tsx`           | Tab antrean kerja berbasis peran serta root Task persisten yang dibuat pengguna terautentikasi di Workspace aktif.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/work/features/:featureId`                               | `FeatureDetailPage.tsx`     | Halaman detail Feature di area konten (Sidebar tetap terlihat) dengan stepper Plan · PRD · Task · Apply; tahap di `?tahap=plan\|prd\|task`. 8 tab lama dipetakan ke tahap dan baris atas (P2a).                                                                                                                                                                                                                                                                                                                                                                                     |
| `/tests/cases/new`, `/tests/cases/:testCaseId/run`        | Direncanakan (ADR-035)      | Halaman tambah dan jalankan Test Case dengan bukti (QA).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/releases/:releaseId`, `/releases/:releaseId/monitoring` | Direncanakan (ADR-035)      | Verifikasi Production, penerimaan user, dan pemantauan pasca-rilis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/my-report`                                              | `MyWorkReportPage.tsx`      | Laporan Saya per peran lintas Workspace aktif (Developer, QA, Feature untuk Owner/Admin/PO; tab bila lebih dari satu): 4 kartu, Giliran kamu, Menunggu orang lain atau Siap masuk rilis, progres, Selesai di periode ini, beban harian yang bisa dilipat, Export CSV (ROLE-REPORTS, MY-WORK-REPORT, FLOW-013). Menu untuk Owner/Admin hanya tampil bila mereka punya Subtask yang belum selesai atau peran PO/Developer/QA di Workspace lain. Halaman "Laporan" (`/reports`, timeline kapasitas tim) dihapus atas keputusan Owner 2026-11-18; `/reports` diarahkan ke `/my-report`. |
| `/members`                                                | `MemberAccessPage.tsx`      | Tim & Akses (dulu Anggota & Akses): satu-satunya tempat mengelola orang — matriks orang × Workspace yang dikelola aktor (Owner/Admin), ubah/tambah/keluarkan per sel, undang ke banyak Workspace, panel per orang (klik nama) untuk kapasitas, cuti, dan reset kata sandi (MEMBER-ACCESS-HUB, AUTH-014, AUTH-015, UX-NAV-CLARITY).                                                                                                                                                                                                                                                  |
| `/user-flows`                                             | `UserFlowPage.tsx`          | Panduan interaktif alur kerja kolaborasi lintas peran.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/workspaces/settings`                                    | `WorkspaceSettingsPage.tsx` | Pengaturan dalam bagian bernavigasi samping (`?tab=`; baris bergulir di HP): Umum, Kalender & Kapasitas, Daftar anggota (hanya dibaca; perubahan lewat Tim & Akses), Alur & Kebijakan, QA (rollout QA assurance; semua member membaca, Owner/Admin mengubah), Log Audit (Owner/Admin), Zona Bahaya (Owner). Tab tak dikenal kembali ke Umum.                                                                                                                                                                                                                                        |
| `/components`                                             | `ComponentGalleryPage.tsx`  | Galeri showcase interaktif untuk memverifikasi seluruh komponen atom, molekul, dan organisme secara terisolasi.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

---

## 4. Design Tokens & _Stitch Contract_

```mermaid
graph LR
    subgraph Tokens["Stitch Design Tokens (apps/web/tailwind.config.js)"]
        Accent["Calm Blue: #8DB4DA\n(Contrast Text: #141413 Charcoal)"]
        Navy["Sidebar Navy: #0B1C30\n(Contrast Text: #FFFFFF)"]
        Done["Selesai / Lulus: #8DB4DA + centang"]
        Amber["Warning / In Review: #F59E0B"]
        Red["Fail / Bug: #F43F5E"]
        Slate["Neutral / Muted: #64748B"]
    end

    subgraph Accessibility["Standar Aksesibilitas WCAG"]
        WCAG["WCAG 2.2 AA untuk teks normal >= 4.5:1\nAAA >= 7:1 hanya untuk pasangan yang diverifikasi"]
        Touch["Minimum Touch Target 44px × 44px"]
        Keyboard["Full Keyboard Focus Outline"]
    end

    Accent --> WCAG
    Navy --> WCAG
    Tokens --> Touch
    Tokens --> Keyboard

    classDef accentToken fill:#8DB4DA,stroke:#6896C4,stroke-width:2px,color:#141413;
    classDef navyToken fill:#0B1C30,stroke:#1E293B,stroke-width:2px,color:#FFFFFF;
    classDef doneToken fill:#8DB4DA,stroke:#6896C4,stroke-width:2px,color:#141413;
    classDef amToken fill:#F59E0B,stroke:#D97706,stroke-width:2px,color:#141413;
    classDef rdToken fill:#F43F5E,stroke:#E11D48,stroke-width:2px,color:#141413;
    classDef slToken fill:#64748B,stroke:#475569,stroke-width:2px,color:#FFFFFF;
    classDef a11y fill:#F1F5F9,stroke:#334155,stroke-width:2px,color:#0F172A;

    class Accent accentToken;
    class Navy navyToken;
    class Done doneToken;
    class Amber amToken;
    class Red rdToken;
    class Slate slToken;
    class Accessibility,WCAG,Touch,Keyboard a11y;
```

Baseline Qlick Hub adalah **WCAG 2.2 AA** untuk teks normal (`>= 4.5:1`) dan kontras non-teks
yang relevan. AAA (`>= 7:1`) hanya boleh diklaim pada pasangan yang telah diverifikasi, misalnya
biru teduh `#8DB4DA` dengan charcoal `#141413`, navy `#0B1C30` dengan putih, dan amber `#F59E0B` dengan charcoal. Warna bukan satu-satunya pembawa status: label,
ikon, dan nama aksesibel tetap wajib tersedia.

Warna utama adalah biru teduh ([ADR-060](adr/ADR-060-CALM-BLUE-ACCENT.md)). Komponen masih menulis kelas
lama seperti `bg-[#B1E743]`; `apps/web/postcss.calm-blue.js` mengubah nilainya menjadi biru saat build.

Aplikasi hanya memakai tiga warna selain abu-abu ([ADR-061](adr/ADR-061-THREE-STATUS-COLORS.md)):

- **Biru:** aksi, pilihan aktif, sedang dikerjakan (biru tipis), dan selesai atau lulus (biru penuh dengan centang).
- **Amber:** perlu perhatian, misalnya menunggu review atau mendekati tenggat.
- **Rose:** bermasalah, misalnya gagal, terblokir, terlambat, atau aksi hapus.

Area (BE, FE, MOB, FS, QA), role, dan jenis dokumen memakai abu-abu dan dibedakan lewat tulisannya. Keluarga
warna Tailwind lain diarahkan ke empat warna ini di `apps/web/tailwind.config.js`.

### Kontrak tema dan gate pencegahan regresi

Setiap komponen atau halaman produksi yang merender surface, border, teks, ikon, fokus, atau state
visual wajib memiliki strategi Light/Dark yang eksplisit: gunakan token semantik (`canvas`,
`surface`, `surface-elevated`, `foreground`, `muted-foreground`, `border`) atau kelas default
beserta pasangan `dark:` yang setara. Aturan ini juga berlaku untuk loading, empty, error,
disabled, dan permission-denied state yang relevan.

Surface media yang memang harus mempertahankan latar gelap untuk keterbacaan gambar/video dapat
menjadi pengecualian hanya bila diberi komentar `theme-check: invariant-media` dengan alasan di
berkasnya. Pengecualian tidak boleh dipakai untuk kartu, form, navigasi, atau konten aplikasi biasa.
`npm run theme:check` memeriksa seluruh `.tsx` produksi di `apps/web/src/components` dan
`apps/web/src/pages`; ia adalah bagian dari `npm run validate`. Pemeriksaan statis ini adalah guard
regresi, bukan pengganti inspeksi kontras dan browser pada kedua tema.

---

## 5. Katalog Lengkap Komponen Atomic (`apps/web/src/components/ui/`)

### 🟢 Atoms

| Komponen         | File Path                     | Penggunaan & Varian                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| :--------------- | :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Illustration`   | `atoms/Illustration.tsx`      | Gambar SVG milik Qlick Hub untuk login, halaman kosong, akses dibatasi, 404, dan kesalahan. Dipakai saat satu halaman atau tab kosong; panel di dalam halaman tetap memakai ikon. Mengikuti tema, tanpa teks di dalam gambar. Tokohnya dari `atoms/Character.tsx`; warna kulit dan rambut (`skin`) hanya untuk tokoh. Gerakan berhenti dalam lima detik, berlanjut saat disorot, dan mati untuk `prefers-reduced-motion`. Kuning di ilustrasi login hanya cahaya dan api, bukan status. |
| `LoginShowcase`  | `organisms/LoginShowcase.tsx` | Karusel ilustrasi login: berganti tiap 7 detik, punya titik pilihan dan tombol jeda, berhenti saat disorot atau difokus, dan mulai dalam keadaan jeda untuk `prefers-reduced-motion`.                                                                                                                                                                                                                                                                                                   |
| `Button`         | `atoms/Button.tsx`            | Varian: `primary` (`#8DB4DA`), `secondary`, `danger`, `ghost`, `link`. Size: `sm`, `md`, `lg`.                                                                                                                                                                                                                                                                                                                                                                                          |
| `IconButton`     | `atoms/IconButton.tsx`        | Tombol aksi ikon dengan ukuran minimum 44px dan `aria-label`.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Badge`          | `atoms/Badge.tsx`             | Badge status atau hitungan numerik.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Input`          | `atoms/Input.tsx`             | Field input teks standar dengan state error dan helper text.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Textarea`       | `atoms/Textarea.tsx`          | Field teks multi-baris; `characterLimit` menampilkan `CharacterCount`.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `CharacterCount` | `atoms/CharacterCount.tsx`    | Jumlah terpakai/batas untuk field panjang; teks tidak dipotong.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Select`         | `atoms/Select.tsx`            | Pilihan dropdown tunggal.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Checkbox`       | `atoms/Checkbox.tsx`          | Checkbox acceptance criteria dan pemilihan item massal.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Avatar`         | `atoms/Avatar.tsx`            | Gambar profil pengguna atau inisial nama.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Card`           | `atoms/Card.tsx`              | Kontainer kartu dengan radius 16px.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Alert`          | `atoms/Alert.tsx`             | Banner informasi / peringatan visual.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Accordion`      | `atoms/Accordion.tsx`         | Bagian buka-tutup konten.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `LoadingSpinner` | `atoms/LoadingSpinner.tsx`    | Indikator proses pemuatan data.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ProgressBar`    | `atoms/ProgressBar.tsx`       | Indikator kemajuan persentase kelulusan tes/task.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Skeleton`       | `atoms/Skeleton.tsx`          | Shimmer placeholder saat data sedang dimuat.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Tooltip`        | `atoms/Tooltip.tsx`           | Petunjuk mengambang pada elemen interaktif.                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### 🟡 Molecules

Komponen perencanaan Feature memakai `FeatureSpecRequiredChecklist` (checklist draf dari evaluator
shared, tautan ke field dan target44px) dan `FeaturePlanningStageBadge` (label Tahap dari respons
backend; tidak menghitung tahap di React). Keduanya memakai atom/theme yang ada.

| Komponen                   | File Path                                      | Penggunaan                                                                                                                                        |
| :------------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TaskStatusBadge`          | `molecules/TaskStatusBadge.tsx`                | Status task: `todo`, `in_progress`, `in_review`, `changes_requested`, `done`, `canceled`; juga state QA presentasional.                           |
| `BugStatusBadge`           | `molecules/BugStatusBadge.tsx`                 | Status bug: `critical`, `high`, `medium`, `low`.                                                                                                  |
| `DeliveryTraceSignal`      | `molecules/DeliveryTraceSignal.tsx`            | Indikator visual keterhubungan requirement dan delivery.                                                                                          |
| `ReleaseReadinessSignal`   | `molecules/ReleaseReadinessSignal.tsx`         | Meteran kesiapan rilis dari snapshot backend.                                                                                                     |
| `TaskScheduleHealthBadge`  | `molecules/TaskScheduleHealthBadge.tsx`        | Status kesehatan jadwal task (on-track / overdue).                                                                                                |
| `DateRangePicker`          | `molecules/DateRangePicker.tsx`                | Pemilih rentang tanggal target jadwal rilis.                                                                                                      |
| `EvidenceCard`             | `molecules/EvidenceCard.tsx`                   | Kartu ringkasan bukti pengujian (thumbnail & tautan).                                                                                             |
| `EmptyState`               | `molecules/EmptyState.tsx`                     | State kosong dengan ilustrasi lintas tema atau fallback ikon.                                                                                     |
| `SearchInput`              | `molecules/SearchInput.tsx`                    | Input pencarian dengan ikon dan tombol reset instan.                                                                                              |
| `SubtaskRoleTimeline`      | `molecules/SubtaskRoleTimeline.tsx`            | Timeline visual perjalanan subtask dari Dev ke QA; mendukung mode Hero Gantt fokus jadwal Feature (`timeline`) dan alur `handoff` terpisah.       |
| `SubtaskProgressCharts`    | `molecules/SubtaskProgressCharts.tsx`          | Ringkasan grafik mini tahap Task: Donut progres status Subtask dan batang beban per area delivery aktif.                                          |
| `TaskHierarchyBreadcrumb`  | `molecules/TaskHierarchyBreadcrumb.tsx`        | Remah roti hierarki navigasi `Workspace > Folder > Task`.                                                                                         |
| `Drawer`                   | `molecules/Drawer.tsx`                         | Panel geser samping untuk detail tugas.                                                                                                           |
| `Modal`                    | `molecules/Modal.tsx`                          | Kotak dialog modal dengan backdrop.                                                                                                               |
| `CommandPaletteModal`      | `molecules/CommandPaletteModal.tsx`            | Palet pencarian & navigasi cepat global (`⌘K` / `Ctrl+K`) ke halaman workspace dan Feature aktif yang sudah dimuat.                               |
| `Snackbar`                 | `molecules/Snackbar.tsx`                       | Toast notifikasi aksi sukses / gagal.                                                                                                             |
| `Tabs`                     | `molecules/Tabs.tsx`                           | Navigasi tab untuk pengelompokan konten.                                                                                                          |
| `FeatureStageStepper`      | `molecules/FeatureStageStepper.tsx`            | Stepper tahap Feature Plan · PRD · Task · Apply: tahap saat ini, tahap yang dilihat, dan tahap yang belum bisa dibuka.                            |
| `QaWorkflowSummaryWidget`  | `molecules/QaWorkflowSummaryWidget.tsx`        | Widget 3-tile Traffic Light Quality Gate (Cakupan & Siklus Uji, Langkah Kerja Selanjutnya, Status Prasyarat Kesiapan).                            |
| `QaExecutionFilterToolbar` | `molecules/QaExecutionFilterToolbar.tsx`       | Toolbar filter eksekusi Test Case (Quick Progress Bar, Status Tabs Lulus/Gagal/Terblokir, Toggle Split/List View).                                |
| `FormattedText`            | `molecules/FormattedText.tsx`                  | Renderer Markdown aman dengan preview media (`MediaLightboxModal`), diagram Mermaid (`MermaidViewer`), dan chart metric (`PrdMetricChartViewer`). |
| `NotificationItem`         | `molecules/notifications/NotificationItem.tsx` | Item kartu notifikasi in-app (`NotificationDropdown`) dengan indikator status belum dibaca dan navigasi keyboard.                                 |

### 🟣 Organisms

`taskDetail/FeatureSpecDraftPanel` mengorkestrasi editor `FeatureSpecPrdEditor` dan
`FeatureSpecTasksEditor`, draft berversi, konfirmasi AI replacement dan Apply. Operasi API berada
di hook `useFeatureSpecActions`; page tetap mengomposisi routing/data/izin. Preview responsif
PRD/Task/Apply tercatat di phase P5e–P5g Feature SIMPLE-UI-DELIVERY-FLOW.

| Komponen                    | File Path                                            | Penggunaan                                                                                                                                                                                                                                                                               |
| :-------------------------- | :--------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FolderTree`                | `organisms/FolderTree.tsx`                           | Pohon folder interaktif untuk navigasi struktur workspace.                                                                                                                                                                                                                               |
| `TaskCollection`            | `organisms/TaskCollection.tsx`                       | Daftar / tabel Feature utama dengan pengelompokan (`Status \| Folder \| Prioritas`), expand nested subtasks, dan sinyal delivery.                                                                                                                                                        |
| `TaskTimelineView`          | `organisms/TaskTimelineView.tsx`                     | Visualisasi Gantt chart durasi subtask.                                                                                                                                                                                                                                                  |
| `TaskDetailDrawer`          | `organisms/TaskDetailDrawer.tsx`                     | Penampil seluruh konteks parent Task, Requirements, Tests, Bugs, dan Dokumen. `layout="page"` dipakai halaman detail Feature; `layout="drawer"` (default) masih dipakai Task Hub untuk subtask dan tautan langsung sampai P2b.                                                           |
| `TaskDetailProductBriefTab` | `organisms/taskDetail/TaskDetailProductBriefTab.tsx` | Product Brief berversi untuk konteks, referensi eksternal, In Scope, dan Out of Scope Feature.                                                                                                                                                                                           |
| `TaskDetailPageFrame`       | `organisms/taskDetail/TaskDetailPageFrame.tsx`       | Kerangka halaman (judul, tombol kembali, properties bar, bagian di baris atas, toolbar, sticky right rail, footer) untuk detail Feature; pengganti Drawer di area konten.                                                                                                                |
| `FeaturePropertiesBar`      | `organisms/taskDetail/FeaturePropertiesBar.tsx`      | Strip properti inline di bawah judul Feature (Status, Prioritas, Jadwal, Folder, PIC, Readiness) untuk Planner dan mode baca-saja untuk peran lain (`FLOW-002`, `DOMAIN-005`).                                                                                                           |
| `FeatureContextRail`        | `organisms/taskDetail/FeatureContextRail.tsx`        | Sticky right rail 3 tab (`Rilis & Gate`, `Diskusi`, `Aktivitas & Bug`) untuk menjaga ringkasan tahap, `ReleaseAssurancePanel`, diskusi, dan bug/aktivitas tetap terlihat di halaman Feature.                                                                                             |
| `FeatureStagePanels`        | `organisms/taskDetail/FeatureStagePanels.tsx`        | Ringkasan PRD dan Task serta panel Kelengkapan PRD dan Cakupan requirement untuk halaman Feature, dari jejak delivery.                                                                                                                                                                   |
| `SubtaskWorkView`           | `organisms/myTasks/SubtaskWorkView.tsx`              | Halaman kerja subtask `/work/subtasks/:subtaskId`: strip status, kriteria Selesai jika (cek mandiri), diskusi, Mulai dikerjakan dan Kirim ke QA. Util rute: `lib/utils/taskRoutes.ts`.                                                                                                   |
| `TestCaseEditor`            | `organisms/myTasks/TestCaseEditor.tsx`               | Form tambah Test Case `/tests/cases/new`: Menguji AC (chip), skenario, langkah, hasil diharapkan, panel cakupan Requirement. Presentasional; penyimpanan di `TestCaseNewPage`.                                                                                                           |
| `TestCaseRunView`           | `organisms/myTasks/TestCaseRunView.tsx`              | Halaman jalankan `/tests/cases/:id/run`: Cara uji, hasil run, bukti (unggah/tempel/tautan), bukti susulan, riwayat, Berikutnya. Presentasional; data di `TestCaseRunPage`.                                                                                                               |
| `QaSubtaskWorkView`         | `organisms/myTasks/QaSubtaskWorkView.tsx`            | Halaman kerjaan QA `/work/subtasks/:id` (desain 08): pesan serah-terima, Test Case per Requirement dengan Lulus/Gagal, panel status. Presentasional; data di `pages/QaSubtaskWorkSection.tsx`.                                                                                           |
| `RequirementManager`        | `organisms/RequirementManager.tsx`                   | Pengelola daftar Requirement dan Acceptance Criteria terkait fitur.                                                                                                                                                                                                                      |
| `FeatureReadinessPanel`     | `organisms/FeatureReadinessPanel.tsx`                | Pemeriksaan dan baseline kesiapan root Feature dalam mode observasi.                                                                                                                                                                                                                     |
| `RequirementFindingPanel`   | `organisms/RequirementFindingPanel.tsx`              | Temuan Requirement, klarifikasi, triage lintas peran, dan penyelesaian pada root Feature.                                                                                                                                                                                                |
| `QaTraceabilityMatrix`      | `organisms/QaTraceabilityMatrix.tsx`                 | Matriks ketertelusuran hubungan antara Requirement, Test Case, dan Bug.                                                                                                                                                                                                                  |
| `ReleaseAssurancePanel`     | `organisms/ReleaseAssurancePanel.tsx`                | Panel evaluasi kesiapan rilis, QA Sign-off, dan PO Release Decision.                                                                                                                                                                                                                     |
| `BugExperiencePanel`        | `organisms/BugExperiencePanel.tsx`                   | Panel Bug dengan aksi retest kontekstual tanpa UUID dan histori siklus perbaikan #1..n.                                                                                                                                                                                                  |
| `EvidencePreviewModal`      | `organisms/EvidencePreviewModal.tsx`                 | Modal preview media (Google Drive, video player YouTube/Loom, gambar fullscreen).                                                                                                                                                                                                        |
| `MyTasksDashboard`          | `organisms/MyTasksDashboard.tsx`                     | Dashboard utama antrean kerja personal berbasis peran dengan header ringkas, tombol Muat ulang, dan indikator fokus inline.                                                                                                                                                              |
| `RoleAwareWorkQueuePanel`   | `organisms/myTasks/RoleAwareWorkQueuePanel.tsx`      | Orkestrator antrean kerja bergaya ClickUp: menyusun `WorkQueueToolbar` (pencarian, chip jenis pekerjaan, tenggat, prioritas; filter disimpan di URL), Spotlight "Mulai dari sini", dan grup list _collapsible_ (`WorkQueueRow`) selebar halaman tanpa panel kanan (MY-TASKS-FLOW-ALIGN). |
| `CreatedByMeTaskPanel`      | `organisms/myTasks/CreatedByMeTaskPanel.tsx`         | Daftar root Task persisten yang dibuat pengguna saat ini, lengkap dengan filter dan pagination.                                                                                                                                                                                          |
| `QaTestingDesk`             | `organisms/myTasks/QaTestingDesk.tsx`                | Meja kerja QA untuk Run/Result, contextual Bug retest, intake Test Case, dan evidence hasil uji.                                                                                                                                                                                         |
| `DevWorkingDesk`            | `organisms/myTasks/DevWorkingDesk.tsx`               | Meja kerja Developer untuk mengelola subtask aktif dan perbaikan bug.                                                                                                                                                                                                                    |
| `TestCaseImportWizardModal` | `organisms/myTasks/TestCaseImportWizardModal.tsx`    | Wizard 3-langkah untuk impor Test Case dari spreadsheet CSV/XLSX.                                                                                                                                                                                                                        |
| `WorkspaceMembersTable`     | `organisms/WorkspaceMembersTable.tsx`                | Tabel manajemen anggota workspace, peran, dan spesialisasi dev.                                                                                                                                                                                                                          |
| `NotificationBell`          | `organisms/notifications/NotificationBell.tsx`       | Tombol lonceng notifikasi di Header beserta indikator unread count dan kontrol buka-tutup panel notifikasi.                                                                                                                                                                              |
| `NotificationDropdown`      | `organisms/notifications/NotificationDropdown.tsx`   | Panel daftar notifikasi tim dengan filter (`Semua`, `Belum Dibaca`, `Sebutan`, `Tenggat`), status Web Push FCM, dan aksi baca/hapus semua.                                                                                                                                               |

Direncanakan oleh ADR-035 (belum ada di kode): `HandoffTimeline` (riwayat serah-terima antar peran)
dan `WorkQueueItem` bila audit reuse membuktikan belum ada. Baris katalog ditambahkan saat komponennya dibangun.

### 🔵 Templates

| Komponen                   | File Path                                | Penggunaan                                                                                                   |
| :------------------------- | :--------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| `TaskHubDashboardTemplate` | `templates/TaskHubDashboardTemplate.tsx` | Kerangka tata letak 3-panel Work Hub (Header, Metrics, Date Presets, Folder Tree & Tasks).                   |
| `AppLayoutTemplate`        | `templates/AppLayoutTemplate.tsx`        | Shell aplikasi global (Sidebar Navy, Header Workspace, Breadcrumb, Floating Alerts & Drawers).               |
| `AuthLayoutTemplate`       | `templates/AuthLayoutTemplate.tsx`       | Kerangka halaman autentikasi (`/login`, `/forgot-password`, `/reset-password`) mode `split` atau `centered`. |

---

## 6. Diagram Penanganan State Antarmuka (_UI State Handling_)

Setiap komponen yang menampilkan data asynchronous wajib menangani 5 state antarmuka:

```mermaid
graph TD
    Req["Request Data from API"] --> StateHandler{"Status Data API?"}

    StateHandler -->|"loading"| S_Loading["1. Loading State\n(Render Skeleton / LoadingSpinner)"]
    StateHandler -->|"empty"| S_Empty["2. Empty State\n(Render EmptyState Component + Action CTA)"]
    StateHandler -->|"error"| S_Error["3. Error State\n(Render Alert + Retry Action Button)"]
    StateHandler -->|"forbidden"| S_Deny["4. Permission Denied State\n(Render AccessRestricted Organism)"]
    StateHandler -->|"success"| S_Success["5. Success / Ready State\n(Render Atoms / Molecules / Organisms)"]

    classDef load fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0B1C30;
    classDef empty fill:#F1F5F9,stroke:#64748B,stroke-width:2px,color:#334155;
    classDef error fill:#FEE2E2,stroke:#EF4444,stroke-width:2px,color:#991B1B;
    classDef deny fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef ok fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#14532D;

    class S_Loading load;
    class S_Empty empty;
    class S_Error error;
    class S_Deny deny;
    class S_Success ok;
```

---

## 7. Responsive & Atomic Quality Gate

Kebijakan ini berlaku untuk **web responsif** Qlick Hub. Ia tidak mengklaim menguji atau mengatur
aplikasi native iOS/Android; delivery area `mobile` native memerlukan keputusan, tooling, dan
evidence sendiri sebelum diaktifkan.

### A. Matriks responsif wajib

Setiap perubahan UI membuktikan perilaku pada tiga kelas viewport berikut, menggunakan ukuran
representatif yang dicatat dalam evidence:

| Kelas   | Rentang/breakpoint yang dilindungi | Minimum pemeriksaan                                                                                                 |
| ------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Ponsel  | `< 768px`                          | Tidak ada overflow horizontal, hierarchy tetap terbaca, target sentuh dan drawer/modal dapat dipakai.               |
| Tablet  | `768px–1023px`                     | Layout transisi tidak menyembunyikan aksi, grid/kolom tidak saling bertabrakan, dan navigasi tetap dapat dijangkau. |
| Desktop | `≥ 1024px`                         | Layout lebar memakai ruang dengan benar tanpa merusak shell, tabel, drawer, atau keyboard flow.                     |

Evidence minimum memuat viewport yang benar-benar diperiksa, route/komponen, mode terang/gelap bila
terdampak, serta keyboard, fokus, touch target, loading, empty, error, disabled, dan
permission-denied state yang relevan. Bukti visual/manual tidak digantikan oleh asumsi dari class
Tailwind; test komponen tidak menggantikan pemeriksaan responsif saat layout berubah.

### B. Gate pemeliharaan Atomic Design

Sebelum membuat atau memperbesar komponen, pencariannya harus mencakup katalog, Component Gallery,
dan pemakaian komponen serupa. Hasilnya mencatat komponen yang dipakai ulang atau alasan berbukti
mengapa tidak ada yang cocok. Page hanya mengorkestrasi route, data, permission, dan komposisi;
perhitungan bisnis atau pola presentasi berulang tidak boleh disimpan di Page.

Komponen **wajib dipecah** ketika ia memiliki dua atau lebih tanggung jawab yang dapat diuji atau
digunakan ulang secara mandiri—misalnya pengambilan/normalisasi data, logika interaksi terpisah,
dan presentasi berulang—atau ketika perubahan satu bagian berisiko mengubah konsumen lain yang tidak
terkait. Pemecahan mengikuti lapisan terkecil yang tepat: primitive → atom, kombinasi interaksi
stabil → molekul, modul konteks fitur → organisme, dan komposisi route → template/page. Jumlah baris
semata bukan alasan yang cukup untuk memecah atau mempertahankan komponen.

Review mencatat batas tanggung jawab, props/state/event yang diekspor, konsumen terdampak, test yang
menjaga perilaku sebelum dan sesudah pemecahan, serta temuan duplikasi/artefak usang. Tidak ada
temuan hanya valid jika pencarian dan scope review dicatat. Policies: `UI-001`, `UI-002`, `UI-003`,
`UI-004`.

### Mermaid Studio (FEAT-PRD-MERMAID-STUDIO)

[Mermaid Studio](features/FEAT-PRD-MERMAID-STUDIO/README.md) memakai Modal, Input, Textarea,
Select, Alert dan Button existing. `PrdDiagramList` mengomposisi viewer blok dokumen dengan aksi
edit dari host yang berizin. Studio berisi judul, source Mermaid dan preview: dua kolom pada
layar lebar, vertikal pada phone/tablet. Source dan metadata mengikuti shared contract; tombol
sisipkan memperbarui draf, kemudian penyimpanan dokumen existing tetap diperlukan. Viewer chart
legacy tetap tersedia; builder grafik dan kanvas node telah digantikan oleh editor source.
