# BUG-VERIFY-WITH-EVIDENCE — Tahap 2: PRD (Product Requirements)

**Status:** Menunggu persetujuan
**Gerbang:** G2 — disetujui oleh Owner saat PR rencana ini di-merge
**Solusi terpilih:** [solution.md](solution.md)
**Applicable Policy IDs:** DOC-005, UI-001, UI-002, SDLC-001, QA-003, QA-007, QA-008, QA-011, QA-012

## 1. Tujuan dan pengguna

QA menutup bug yang tidak berasal dari hasil uji dengan bukti yang tidak bisa diubah, sehingga rilis dan
tiket tidak lagi tertahan.

## 2. Requirement dan Acceptance Criteria

| Req ID | Requirement                           | AC ID  | Acceptance Criterion (Given / When / Then)                                                                                                                                                                            | Role        | Bukti minimum (E-level)                    |
| ------ | ------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------ |
| REQ-1  | Bug tanpa hasil uji bisa diverifikasi | AC-1.1 | Given bug `dev_finding`, `production`, `user_ticket`, atau `qa_test` tanpa Test Run dan sudah diperbaiki, When QA mencatat "Lulus" dengan bukti, Then bug `verified` dan punya Retest Attempt                         | QA          | E3 — integration test per sumber           |
|        |                                       | AC-1.2 | Given bug yang sama, When QA mencatat "Gagal" dengan hasil aktual dan bukti, Then bug `reopened` dan Developer diberi tahu                                                                                            | QA          | E3 — integration test                      |
|        |                                       | AC-1.3 | Given bug yang berasal dari Test Run, When verifikasi dengan bukti dikirim, Then 409 dan retest biasa tetap berlaku                                                                                                   | QA          | E3 — integration test                      |
| REQ-2  | Bukti wajib dan tidak bisa diubah     | AC-2.1 | Given tanpa bukti gambar atau video yang bisa dipratinjau, When dikirim, Then 400 dan tidak ada yang tersimpan                                                                                                        | QA          | E3 — integration test                      |
|        |                                       | AC-2.2 | Given catatan verifikasi tersimpan, When diubah atau dihapus langsung di database, Then ditolak trigger; satu perbaikan hanya punya satu hasil                                                                        | —           | E3 — test database                         |
| REQ-3  | Hanya QA yang berhak                  | AC-3.1 | Given Feature punya QA Subtask yang ditugaskan, When QA lain mengirim, Then 403. Given Feature tidak punya QA Subtask yang ditugaskan, When QA mana pun di Workspace mengirim, Then diterima                          | QA          | E3 — integration test 201/403              |
|        |                                       | AC-3.2 | Given Developer, PO, Admin, Owner, atau Support, When mengirim, Then 403                                                                                                                                              | Selain QA   | E3 — integration test 403                  |
| REQ-4  | Aturan bug production tetap berlaku   | AC-4.1 | Given bug `production` atau `user_ticket` tanpa tindak lanjut lengkap, When "Lulus" dikirim, Then 409 yang menyebut field yang kurang                                                                                 | QA          | E3 — integration test                      |
|        |                                       | AC-4.2 | Given bug di Feature "Perbaikan production" dengan penyebab "Tidak ada Test Case", When QA memilih Test Case dari Feature lain di Workspace yang sama, Then tersimpan. Di Feature biasa tetap harus Feature yang sama | QA          | E3 — integration test                      |
| REQ-5  | Gate dan siklus uji konsisten         | AC-5.1 | Given bug terverifikasi dengan bukti, When QA menyelesaikan Subtask, Then `unverified_bug` tidak lagi menahan; siklus uji aktif tidak berubah                                                                         | QA, PO      | E3 — integration test                      |
|        |                                       | AC-5.2 | Given tiket hasil "Jadikan bug", When bug-nya terverifikasi, Then tiket bisa `resolved`                                                                                                                               | QA, Support | E3 — integration test tanpa mengubah model |
| REQ-6  | QA menemukan pekerjaannya             | AC-6.1 | Given bug tanpa hasil uji berstatus Menunggu retest, When QA yang berhak membuka Tugas Saya, Then bug muncul di antrean retest dan membuka halaman bug                                                                | QA          | E3 — integration test + E2E                |
|        |                                       | AC-6.2 | Given Feature tanpa QA Subtask yang ditugaskan, When Developer mengirim perbaikan, Then semua QA Workspace diberi tahu                                                                                                | QA          | E3 — integration test outbox               |
| REQ-7  | Halaman bug mendukung verifikasi      | AC-7.1 | Given QA yang berhak, When memilih "Verifikasi dengan bukti", Then form terkirim dan hasil serta bukti tampil di riwayat                                                                                              | QA          | E3 — E2E desktop dan ponsel                |
|        |                                       | AC-7.2 | Given peran lain, When membuka bug, Then hanya melihat riwayat dan bukti                                                                                                                                              | Selain QA   | E2 — component test                        |
| REQ-8  | Agent QA bisa mencatat verifikasi     | AC-8.1 | Given client MCP milik QA, When memanggil tool verifikasi, Then aturan sama dengan aplikasi dan metadata agent tersimpan di audit                                                                                     | QA          | E3 — integration test MCP                  |

## 3. User flow

```mermaid
flowchart TD
    A["Tugas Saya: antrean retest"] -->|buka bug| B["Halaman bug: Menunggu retest"]
    B --> C{"Bug berasal dari hasil uji?"}
    C -->|ya| D["Mulai retest (alur sekarang)"]
    C -->|tidak| E["Verifikasi dengan bukti"]
    E -->|kirim| F{"Validasi server"}
    F -->|Lulus| G["Terverifikasi"]
    F -->|Gagal| H["Dibuka kembali untuk Developer"]
    F -->|tindak lanjut belum lengkap| I["409: sebut field yang kurang, isian tetap ada"]
    F -->|bukan QA yang berhak| J["403"]
```

| Langkah | Layar / route       | Aksi user                                           | Respons sistem                                  | AC terkait     |
| ------- | ------------------- | --------------------------------------------------- | ----------------------------------------------- | -------------- |
| 1       | `/my-tasks`         | Membuka kartu retest                                | Halaman bug terbuka                             | AC-6.1         |
| 2       | `/work/bugs/:bugId` | Menekan "Verifikasi dengan bukti"                   | Form muncul di halaman yang sama                | AC-7.1         |
| 3       | `/work/bugs/:bugId` | Memilih hasil, environment, mengisi catatan, tautan | Tombol kirim aktif setelah syarat terpenuhi     | AC-2.1         |
| 4       | `/work/bugs/:bugId` | Mengirim                                            | Status dan riwayat berubah tanpa pindah halaman | AC-1.1, AC-1.2 |

## 4. Wireframe per state

### Layar: Halaman bug — route `/work/bugs/:bugId`

```text
┌──────────────────────────────────────────────────────────────┐
│ ‹ Tugas Saya                                  [Buka Feature] │
│ PERBAIKAN BUG · MAJOR                                        │
│ Total pembayaran salah di production                         │
│ [Terbuka] [Dikerjakan] [Menunggu retest] [Terverifikasi]     │
│                                  [Verifikasi dengan bukti]   │
├──────────────────────────────────────────────────────────────┤
│ Verifikasi perbaikan          Kandidat: commit:fix-total     │
│ Hasil        ( ) Lulus   ( ) Gagal                           │
│ Diuji di     [Production ▾]    Build (opsional) [        ]   │
│ Hasil aktual [                     ] wajib bila Gagal        │
│ Bukti        [https://…            ] [+ Tambah tautan]       │
│              Wajib: minimal satu gambar atau video           │
│                                   [Batal] [Simpan hasil]     │
└──────────────────────────────────────────────────────────────┘
```

| State                 | Wireframe / link                                   | Catatan                                             |
| --------------------- | -------------------------------------------------- | --------------------------------------------------- |
| Default (berisi data) | Di atas                                            | Tombol hanya untuk QA yang berhak                   |
| Loading               | Skeleton halaman yang ada; tombol simpan `loading` | Tombol lain terkunci selama menyimpan               |
| Empty                 | "Belum ada perbaikan yang dikirim."                | Teks yang sudah ada                                 |
| Error                 | `Alert` di atas form                               | Isian tidak hilang                                  |
| Disabled              | Alasan tampil di bawah tombol simpan               | Contoh: "Tambahkan minimal satu gambar atau video." |
| Permission-denied     | Tanpa tombol; riwayat tetap terbaca                | QA lain melihat siapa yang berhak                   |

| Breakpoint | Perbedaan layout                                  |
| ---------- | ------------------------------------------------- |
| Phone      | Satu kolom; tombol selebar layar                  |
| Tablet     | Satu kolom; Hasil dan Diuji di sejajar            |
| Desktop    | Form di kolom utama; info bug tetap di sisi kanan |

### Komponen Atomic

| Kebutuhan        | Komponen yang dipakai ulang (`apps/web/src/components/ui`) | Komponen baru? alasan                                                         |
| ---------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Form             | `Button`, `Select`, `Alert`, input tautan dari form Run QA | `BugVerificationForm` (organism): isian dan validasinya berbeda dari resolusi |
| Bukti di riwayat | `EvidenceCard`, `EvidencePreviewModal`                     | Tidak                                                                         |

## 5. Data, contract, authorization

- Data & API: [contracts.md](contracts.md)
- Authorization matrix: [authorization.md](authorization.md)
- Langkah per role: [roles/](roles/)

## 6. Di luar scope

- Mengubah retest bug yang berasal dari hasil uji.
- Unggah file bukti; mewajibkan verifikasi di Production (environment hanya dicatat).

## 7. Unknown yang tersisa

| Pertanyaan                                                                    | Memengaruhi AC | Status                                                                         |
| ----------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------ |
| Apakah bug production dan tiket wajib diverifikasi di environment Production? | AC-1.1         | Usulan: tidak wajib, tetapi dicatat, karena produk belum punya pipeline deploy |
