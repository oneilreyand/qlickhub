# MEMBER-ACCESS-HUB — Tahap 4: Build Phase 07 — Form undang desain 04 + tab Akses sementara

**Status:** Kandidat teruji
**Breakdown:** [../breakdown.md](../breakdown.md)
**AC phase ini:** AC-2.2, AC-4.1, AC-5.3
**Applicable Policy IDs:** AI-009, AI-013, AUTH-001, AUTH-014, AUTH-015, DATA-005, UI-001, UI-003

## 1. Approval Window

| Item                             | Isi                                                                                                                                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task ID                          | P7-BE-1, P7-FE-1, P7-QA-1                                                                                                                                                                                                                                                             |
| Branch / baseline commit         | `feat/mah-p7-invite-form` dari `origin/main` @ `e4dbaa4` (PR #160)                                                                                                                                                                                                                    |
| File/path yang diizinkan         | contracts `workspace.ts`; API `modules/workspaces/internal/` (`workspaceMembership.ts`, `memberExpiry.ts`), test `memberExpiryApiIntegration.test.ts`; Web `InviteMemberModal.tsx`, `MemberAccessMatrix.tsx`, `memberAccessLabels.ts`, `MemberAccessPage.tsx` + test; dokumen Feature |
| Urutan aksi yang diizinkan       | edit → test → commit → patch ke worktree Owner → Owner push → PR → merge                                                                                                                                                                                                              |
| Pemeriksaan yang akan dijalankan | integration PostgreSQL (workspaces), Vitest penuh, typecheck, tangkapan layar desktop/ponsel/gelap, kirim undangan sungguhan di runtime lokal                                                                                                                                         |
| Risiko & recovery                | perubahan endpoint undang bersifat tambahan (`expiresOn` opsional, tanpa migrasi). Revert PR                                                                                                                                                                                          |
| Masa berlaku                     | sampai PR phase ini dibuat                                                                                                                                                                                                                                                            |
| Disetujui                        | reyand (Owner), 2026-12-01 — U5/U6 ("Ikuti desain"); lanjut 2026-12-07 ("bisa kita kerjakan langsung semuanya")                                                                                                                                                                       |

## 2. Log perubahan

| Task    | File berubah                                                                                       | Ringkasan                                                                                                                                                                                                                                                                                                                                                                                                                                   | Commit       |
| ------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| P7-BE-1 | `workspace.ts` (contracts), `workspaceMembership.ts`, `memberExpiry.ts`                            | Undangan menerima `expiresOn` opsional. Batas dipasang dalam transaksi yang sama, hanya pada keanggotaan yang ditambah/dipulihkan, dengan aturan P5 (tanggal lampau 400, Admin→Admin 403) dan log `member_expiry_updated`. Perhitungan akhir hari dipindah ke `accessEndFor()` yang dipakai bersama                                                                                                                                         | PR phase ini |
| P7-FE-1 | `InviteMemberModal.tsx`, `memberAccessLabels.ts`, `MemberAccessMatrix.tsx`, `MemberAccessPage.tsx` | Form satu layar sesuai desain 04 menggantikan wizard 3 langkah: banyak email (dipisah koma, duplikat digabung, maks. 20), template opsional, kartu per Workspace dengan peran dan chip spesialisasi, Akses sementara + tanggal, tombol "Kirim undangan (N orang · M workspace)". Halaman mengirim satu permintaan per email; email yang gagal tetap di form. Tab "Akses sementara (n)" dan status "Akses sementara · Berakhir …" di matriks | PR phase ini |
| P7-QA-1 | `memberExpiryApiIntegration.test.ts`, `InviteMemberModal.test.tsx`, `MemberAccessPage.test.tsx`    | API: batas ikut undangan, rollback tanggal lampau, Admin→Admin 403, format salah 400. Web: parsing email, kartu Workspace, validasi, template + simpan template, banyak email + kegagalan sebagian, tab Akses sementara                                                                                                                                                                                                                     | PR phase ini |

## 3. Pemeriksaan yang dijalankan

| Perintah                                                                        | Environment           | Exit code | Pass / fail / skip | AC               |
| ------------------------------------------------------------------------------- | --------------------- | --------- | ------------------ | ---------------- |
| `node --test dist/modules/workspaces/__tests__/*.test.js`                       | PostgreSQL 16 lokal   | 0         | lihat §5           | AC-2.2, 5.3      |
| `npx vitest run` (apps/web)                                                     | jsdom                 | 0         | lihat §5           | AC-2.2, 4.1, 5.3 |
| Playwright `/members` desktop terang/gelap, iPhone 13; kirim undangan sungguhan | runtime lokal, dev DB | 0         | lihat §5           | AC-2.2, 5.3      |

## 4. Deviasi dari rencana

| Deviasi                                                                                         | Alasan                                                                               | Masih dalam scope? | Persetujuan baru? |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------ | ----------------- |
| "Simpan sebagai template" tetap ada sebagai bagian lipat di bawah form (tidak ada di gambar 04) | Ini satu-satunya cara membuat template (AC-4.1); menghapusnya menghilangkan fitur P4 | Ya                 | Tidak             |
| Banyak email dikirim sebagai beberapa permintaan, bukan satu                                    | Endpoint undang memproses satu orang; email yang gagal ditampilkan dan tetap di form | Ya                 | Tidak             |
| Mode "kelola akses" pada modal lama dihapus                                                     | Tidak lagi dipakai sejak sel matriks menangani perubahan per Workspace (P2)          | Ya                 | Tidak             |
| Status "Sudah berakhir" memakai flag `expired` dari server, bukan jam browser                   | Satu sumber kebenaran (ADR-046)                                                      | Ya                 | Tidak             |

## 5. Hasil

- `node --test dist/modules/workspaces/__tests__/*.test.js` (PostgreSQL 16 lokal) — 0 — 64/0/0, termasuk test P7 baru.
- `npx vitest run` (apps/web) — 0 — 973/0/0 (164 file); `npm --prefix packages/contracts run test` — 0 — 117/0/0.
- `tsc --noEmit` web dan API — 0; ESLint file yang disentuh — 0 masalah.
- Playwright lokal: form 2 email + Developer·Backend + akses sementara → tombol "Kirim undangan (2 orang · 1 workspace)"; 1440 px terang/gelap dan iPhone 13 tanpa overflow. Kirim sungguhan `vendor.p7@contoh.id`: POST 201 dengan `expiresOn: 2026-12-31`, DB `expires_at` = `2026-12-31 17:00 UTC` (akhir hari WIB), log `member_added` lalu `member_expiry_updated`, modal tertutup, tab "Akses sementara (1)", status "Menunggu aktivasi · Berakhir 31 Des 2026".
- PR: Tier 1 (tanpa migrasi).
