# ROLE-WORKLOAD — Tahap 2: PRD (Product Requirements)

**Status:** Disetujui
**Gerbang:** G2 — disetujui oleh PO
**Disetujui:** Owner melalui chat, 2026-12-22. Gambar untuk P2 dan P3 disetujui terpisah sebelum phase itu dimulai
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, UI-003, SDLC-001, FLOW-011, FLOW-013, AUTH-011

## 1. Tujuan dan pengguna

Owner dan Admin membuka Beban kerja dan langsung tahu siapa yang perlu dibantu, karena apa, dan apa yang sedang
dipegang orang itu.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                             | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                              | Role          | Bukti minimum (E-level) |
| ------ | --------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------- |
| REQ-1  | Rumus yang tidak menyembunyikan kerjaan | AC-1.1 | Given lima contoh di bawah tabel ini, Then hasilnya sama persis                                                                                                                         | Semua         | E2                      |
|        |                                         | AC-1.2 | Given Subtask lewat tenggat dan belum selesai, Then poinnya penuh di minggu ini; When dikirim ke QA atau selesai, Then keluar dari beban; When dikembalikan QA, Then masuk lagi         | Developer, QA | E2 + E3                 |
|        |                                         | AC-1.3 | Given hari libur atau cuti, Then kapasitas berkurang dengan jumlah yang sama dan sekali saja, dan poin Subtask yang belum selesai tidak pernah hilang                                   | Semua         | E2 + E3                 |
|        |                                         | AC-1.4 | Given Subtask QA yang Subtask Developernya belum semua dikirim, Then tidak dihitung minggu ini dan jumlahnya disebut; bagian jadwal minggu depan tetap dihitung                         | QA            | E2 + E3                 |
|        |                                         | AC-1.5 | Given minggu yang sama, Then angka seseorang sama di Beban kerja, Ikhtisar, alasan kesehatan Feature, dan Laporan Saya                                                                  | Semua         | E3                      |
|        |                                         | AC-1.6 | Given bug Critical baru, Then persen tidak berubah                                                                                                                                      | Developer     | E3                      |
|        |                                         | AC-1.7 | Given anggota atau minggu bertambah, Then jumlah query tidak bertambah                                                                                                                  | Owner / Admin | E3                      |
|        |                                         | AC-1.8 | Given layar yang menampilkan beban, Then rumusnya, yang tidak dihitung, dan minggu yang berisi rencana dijelaskan dengan teks; kerjaan lewat tenggat ditandai di "Lihat kerjaan"        | Semua         | E2 + E4 lokal           |
| REQ-2  | Beban kerja per peran                   | AC-2.1 | Given Developer (batas 80%) dan QA (batas 60%), Then label Aman, Penuh, atau Perlu dibantu tampil dengan alasannya                                                                      | Owner / Admin | E2 + E3                 |
|        |                                         | AC-2.2 | Given Perbaikan atau Antrean, Then jumlahnya sama dengan daftarnya dan dengan Tugas Saya orang itu                                                                                      | Owner / Admin | E3                      |
|        |                                         | AC-2.3 | Given orang di beberapa Workspace, Then rincian per Workspace berjumlah sama dengan totalnya (selisih pembulatan ≤ 1 per Workspace); Workspace yang tidak dipimpin tanpa nama dan judul | Owner / Admin | E3                      |
| REQ-3  | Detail per orang                        | AC-3.1 | Given halaman detail, Then persen, label, dan jumlahnya sama dengan barisnya di tabel                                                                                                   | Owner / Admin | E3                      |
|        |                                         | AC-3.2 | Given halaman detail, Then tidak ada skor, peringkat, persentase tepat waktu, atau jumlah bug yang disebabkan; selain Owner/Admin yang memimpin Workspace orang itu ditolak             | Semua         | E3                      |
| REQ-4  | Antrean keputusan                       | AC-4.1 | Given keputusan PO yang menunggu, Then jumlah dan umur tertuanya tampil per Workspace                                                                                                   | Owner / Admin | E3                      |
|        |                                         | AC-4.2 | Given Owner/Admin membuka Ikhtisar, Then "Perlu tindakanmu" berisi keputusan yang menunggu dia                                                                                          | Owner / Admin | E3                      |
| REQ-5  | Support                                 | AC-5.1 | Given angka SLA sudah ditetapkan, Then tiket terbuka dan yang melewati SLA tampil per Workspace                                                                                         | Owner / Admin | E3                      |

Contoh untuk AC-1.1, kapasitas 15 poin, kerja Senin–Jumat:

| Kasus                                                                  | Hitungan | Hasil           |
| ---------------------------------------------------------------------- | -------- | --------------- |
| Senin, satu XL telat dari minggu lalu                                  | 8 ÷ 15   | 53%             |
| Senin, Jumat libur, telat 3 poin dan minggu ini 5 poin                 | 8 ÷ 12   | 67%             |
| Senin, Jumat libur, QA siap diuji 6 poin dan menunggu Developer 5 poin | 6 ÷ 12   | 50%, 1 menunggu |
| Rabu, satu M belum dimulai, tenggat Jumat                              | 3 ÷ 9    | 33%             |
| Senin, Jumat libur, satu M berjadwal Jumat–Minggu                      | 3 ÷ 12   | 25%             |

## 3. User flow

```mermaid
flowchart TD
    A["Leader Hub: Ikhtisar"] -->|tab| B["Beban kerja"]
    B -->|GET /leader/workload| C{"Backend"}
    C -->|ok| D["Tabel anggota per minggu"]
    C -->|bukan Owner/Admin| E["State: permission-denied"]
    C -->|error| F["State: error + Coba lagi"]
    D -->|Lihat kerjaan| G["Daftar Subtask, yang lewat tenggat ditandai"]
    G -->|klik Subtask| H["Halaman Subtask"]
```

| Langkah | Layar / route              | Aksi user               | Respons sistem                                         | AC terkait     |
| ------- | -------------------------- | ----------------------- | ------------------------------------------------------ | -------------- |
| 1       | `/leader-hub?tab=timeline` | Buka tab                | Persen per anggota dan minggu, dengan keterangan rumus | AC-1.5, AC-1.8 |
| 2       | sama                       | Klik Lihat kerjaan      | Subtask di rentang itu dan yang lewat tenggat          | AC-1.2, AC-1.8 |
| 3       | `/my-report`               | Buka Beban kerja harian | Rencana sebelum hari ini, sisa kerjaan mulai hari ini  | AC-1.5, AC-1.8 |

## 4. Wireframe per state

### Layar: Leader Hub › Beban kerja — route `/leader-hub?tab=timeline`

P1 memakai susunan layar yang ada dan hanya mengubah keterangannya. Gambar P2–P3 (tab Beban kerja, Detail per orang,
panel Ikhtisar) ada di [canvas](https://claude.ai/artifact/VJmr84Vwx9Xp8Q4HRvN1ZP) milik Owner dan disalin ke folder
ini setelah disetujui.

| State                 | Wireframe / link                      | Catatan                                                               |
| --------------------- | ------------------------------------- | --------------------------------------------------------------------- |
| Default (berisi data) | Susunan P8 LEADER-PIPELINE-HUB        | Tanda * berarti ada yang tidak dihitung; penjelasannya di bawah tabel |
| Loading               | Skeleton yang ada                     | `aria-busy`                                                           |
| Empty                 | "Belum ada anggota untuk ditampilkan" |                                                                       |
| Error                 | Alert + Coba lagi                     |                                                                       |
| Disabled              | Tidak ada                             |                                                                       |
| Permission-denied     | "Leader Hub khusus Owner dan Admin"   |                                                                       |

| Breakpoint | Perbedaan layout                                                    |
| ---------- | ------------------------------------------------------------------- |
| Phone      | Tabel digeser di dalam kotaknya (P1); menjadi kartu per orang di P2 |
| Tablet     | Sama dengan desktop                                                 |
| Desktop    | Tabel anggota dan minggu                                            |

### Komponen Atomic

| Kebutuhan            | Komponen yang dipakai ulang (`apps/web/src/components/ui`) | Komponen baru? alasan |
| -------------------- | ---------------------------------------------------------- | --------------------- |
| Tabel, panel, grafik | `LeaderWorkloadView`, `TeamLoadPanel`, `DailyLoadChart`    | Tidak ada di P1       |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Poin untuk bug atau review, penilaian per orang, pemindahan kerjaan otomatis, notifikasi beban.

## 7. Unknown yang tersisa

| Pertanyaan                        | Memengaruhi AC  | Status         |
| --------------------------------- | --------------- | -------------- |
| Apakah gambar P2–P3 sudah sesuai? | AC-2.x – AC-4.x | Menunggu Owner |
