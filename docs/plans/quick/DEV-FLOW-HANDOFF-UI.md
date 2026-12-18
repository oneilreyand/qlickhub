# QUICK — DEV-FLOW-HANDOFF-UI Serah-terima Developer ke QA yang jelas dan kotak tulis Diskusi yang lega

**Status:** Selesai
**WRA:** 2/16 (rubrik `docs/4_AGENT_DEV_GUIDELINES.md` §2A.B) — Kejelasan requirement 1 (desain disetujui; reviewer diambil dari subtask QA Feature), Lapisan terdampak 0 (frontend saja), Data/migrasi 0, Authorization 0 (aturan status tidak berubah), Shared contract 0, Ketersinggungan 1 (halaman subtask Dev, halaman Bug, panel Diskusi Feature lewat `TaskCommentBox` mode padat), Validasi 0, Ketergantungan eksternal 0. Status: Ready.

Status yang diizinkan: Draft, Menunggu persetujuan, Disetujui, Selesai, Blocked.

Audit dan rencana: Project qlickHub `plans/DEV_FLOW_AUDIT_PLAN.md` (DF-1, DF-2; DF-3 notifikasi QA dikerjakan di PR terpisah). Desain: kanvas "Detail Subtask Dev — serah-terima ke QA" (https://claude.ai/artifact/6baybwZ9YR2ne2SjKGfCAz).

## Problem

- Gejala: Developer tidak tahu cara menyelesaikan subtask. Tahap "Selesai" tampak bisa dicapai sendiri; tombol "Kirim ke QA" nonaktif karena "Selesai jika" belum dicentang, tetapi alasannya jauh dari daftar kriteria sehingga terlihat seperti pesan untuk QA yang wajib; form pesan/build/lingkungan dijejalkan di kolom 320 px di samping tahapan; setelah dikirim tidak terlihat siapa reviewernya; kotak tulis Diskusi di panel kanan ±200 px × 2 baris dan terdorong keluar layar.
- Bukti: screenshot Owner 2026-12-18 22:26 (`/work/subtasks/8ee32ff4…`); `SubtaskWorkView.tsx` (FLOW, form di `flowToolbar`), `TaskCommentBox.tsx` (varian stream non-padat di rail 320 px), `taskPolicy.ts` (Developer tidak boleh `in_review → done`; review independen §5).
- Penyebab: halaman subtask menaruh serah-terima di header dan tidak menjelaskan aturan review independen; rail subtask tidak memakai mode padat yang dibuat untuk panel sempit.

## Perubahan

- File/path:
  - `apps/web/src/components/ui/organisms/myTasks/SubtaskHandoffCard.tsx` (baru)
  - `apps/web/src/components/ui/organisms/myTasks/SubtaskWorkView.tsx` + `__tests__/SubtaskWorkView.test.tsx`
  - `apps/web/src/pages/SubtaskWorkPage.tsx`
  - `apps/web/src/components/ui/organisms/myTasks/BugWorkView.tsx`
  - `apps/web/src/components/ui/molecules/TaskCommentBox.tsx` + `__tests__/TaskCommentBox.test.tsx`, `apps/web/src/components/ui/molecules/SubtaskCommentBox.tsx`
  - `apps/web/src/components/ui/organisms/taskDetail/TaskDetailPageFrame.tsx`
  - `apps/web/e2e/specs/e2e-sdlc-flow.spec.ts`, `apps/web/e2e/specs/subtask-revision-context.spec.ts`
  - `apps/web/e2e/specs/qa-page-work.spec.ts` (perbaikan test yang sudah merah di `main`, lihat Hasil)
  - `docs/plans/quick/DEV-FLOW-HANDOFF-UI.md`
- Isi (DF-1):
  - Tahapan subtask menyebut pelakunya (Developer / QA menguji / disetujui QA) dan baris **Langkah berikutnya** sesuai status, dengan tombol "Selesai jika x/y ↓" yang menggulir ke daftar kriteria. "Mulai dikerjakan" tetap di baris ini.
  - Kartu baru **Serahkan ke QA** di bawah "Selesai jika": penjelasan bahwa QA yang menandai Selesai, tombol Kirim ke QA (aktif setelah semua kriteria dicentang), alasan nonaktif yang bisa diklik, catatan/build/lingkungan opsional di balik "+ Tambah catatan untuk QA (opsional)" (kotak 4 baris selebar kartu). Revisi memakai "Kirim ulang ke QA". Status `in_review` menampilkan "Menunggu review QA" dengan nama QA yang ditugaskan di Feature (dari `trace.featureSubtasks`, tanpa API baru).
  - Owner/Admin/PO yang bukan pelaksana mendapat konfirmasi "Kirim ke QA atas nama {Developer}" (D2). Aturan backend tidak berubah.
  - Daftar "Selesai jika" disorot selama masih ada kriteria terbuka.
  - Halaman Bug: tahapan juga menyebut pelakunya; form "Kirim perbaikan" sudah terpisah dan mewajibkan catatan, jadi tidak diubah.
- Isi (DF-2):
  - `TaskCommentBox` mode padat: kotak tulis selebar panel, mulai 3 baris dan tumbuh sampai ±240 px, teks 14 px, tombol aksi ≥36 px, petunjuk Ctrl/⌘+Enter; daftar pesan memakai `maxHeight` (bukan 260 px tetap).
  - Halaman subtask memakai mode padat dengan tinggi daftar mengikuti layar (`min(480px, 100vh − 26rem)`), sehingga kotak tulis tetap terlihat; rail `TaskDetailPageFrame` 360 px di layar ≥1280 px.
- Bukan scope: notifikasi ke QA saat Developer mengirim (DF-3, PR backend terpisah), perubahan aturan status, API, kontrak, migrasi, halaman subtask QA (tidak punya panel Diskusi).

Policy: `UI-001`, `UI-002`, `UI-004`, `UI-005`, `FLOW-001`, `SDLC-002`, `TEST-001`, `AI-020`.

## Acceptance Criteria → bukti

| AC                                                                                                                                    | Bukti yang dibutuhkan (E-level) | Perintah / observasi                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| AC-1: Tahapan menyebut pelaku dan "Langkah berikutnya" menjelaskan Selesai diberikan QA.                                              | E2                              | `SubtaskWorkView.test.tsx` ("marks the current step…")                                                                         |
| AC-2: Kirim ke QA nonaktif sampai semua kriteria dicentang; alasannya menautkan daftar kriteria; catatan opsional dikirim bila diisi. | E2                              | `SubtaskWorkView.test.tsx` (disables/enables/sends/without message)                                                            |
| AC-3: `in_review` menampilkan "Menunggu review QA" dengan nama reviewer; revisi memakai "Kirim ulang ke QA".                          | E2                              | `SubtaskWorkView.test.tsx`                                                                                                     |
| AC-4: Planner bukan pelaksana harus mengonfirmasi kirim atas nama Developer.                                                          | E2                              | `SubtaskWorkView.test.tsx` ("asks a Planner to confirm…")                                                                      |
| AC-5: Kotak tulis panel sempit 3 baris, teks 14 px, selebar panel, dengan petunjuk keyboard.                                          | E2                              | `TaskCommentBox.test.tsx`                                                                                                      |
| AC-6: Tidak ada regresi; spec E2E alur Dev → QA diperbarui untuk lokasi catatan dan penanda tahap.                                    | E2 (+E3 di CI)                  | seluruh Vitest web, `eslint`, `typecheck`, `theme:check`, `docs:check`, `docs:completeness`, `sdlc:check`, build; E2E di CI PR |

## Approval Window

- Task / baseline: `DEV-FLOW-HANDOFF-UI` @ `95b5d80c`
- Path yang diizinkan: path di bagian Perubahan
- Urutan aksi: edit → test → commit → push branch → PR (Tier 1). PR menunggu Owner untuk merge.
- Masa berlaku dan stop condition: berhenti bila memerlukan perubahan API, kontrak, migrasi, aturan status, atau path Tier 2.

**Disetujui:** Owner melalui chat, 2026-12-18 — "ok kerjakan perubahan ini" atas audit alur Developer dan desain serah-terima (rekomendasi D1–D4).

## Hasil

- `npx vitest run` (`apps/web`, seluruh suite) — exit 0 — 188 file, 1128 passed, 0 failed, 0 skipped.
- `SubtaskWorkView.test.tsx` + `TaskCommentBox.test.tsx` — 41 passed. Ekspektasi yang diganti mengikuti desain yang disetujui (bukan dihapus untuk hijau): teks alasan nonaktif → kalimat kartu "Serahkan ke QA" + tautan "x dari y, buka daftar"; label "Pesan untuk QA (opsional)" → "Catatan untuk QA (opsional)" di balik tautan; `aria-current` pindah ke `<li>` tahap; revisi memakai "Kirim ulang ke QA"; mode padat kini menampilkan petunjuk keyboard. Test baru: reviewer saat `in_review`, konfirmasi kirim atas nama Developer, keterangan pelaku tahap.
- Spec E2E diperbarui dengan alasan tercatat: `e2e-sdlc-flow.spec.ts` membuka "+ Tambah catatan untuk QA (opsional)" sebelum mengisi build/lingkungan; `subtask-revision-context.spec.ts` memeriksa `li[aria-current="step"]`. E2E berjalan di CI PR.
- `eslint` + `prettier --check` pada file TS/TSX yang berubah — exit 0, 0 warning.
- `npm --prefix apps/web run typecheck`, `npm run theme:check`, `npm run docs:check`, `npm run docs:completeness` (0 gap baru), `npm run sdlc:check -- --base origin/main` — exit 0.
- `npm --prefix apps/web run build` — exit 0 — 1899 modul.
- Lingkungan: salinan bersih `origin/main` @ `95b5d80c` + perubahan ini, Node 22, `npm ci` (Linux).
- Quality review (§2A.H): reuse `Button`, `Input`, `Textarea`, `formatQaHandoffBody`, `trace.featureSubtasks`; logika serah-terima dipindah ke organism `SubtaskHandoffCard` (UI-004); state form di `SubtaskWorkView` dan import yang tak terpakai dihapus; mode padat `TaskCommentBox` dipakai ulang, bukan komponen baru.
- PR dan tier: Tier 1 (`AI-020`, tanpa path `quality/tier2-paths.txt`); merge menunggu Owner.
- CI E2E PR #252 merah karena `qa-page-work.spec.ts` C, yang **juga gagal di `main` @ `95b5d80c`** tanpa perubahan ini (dijalankan ulang lokal: 1 failed, 5 passed). Locator `getByText('Sedang diuji')` menemukan dua elemen (kartu "Info subtask QA" dan rail "Status uji"). Assertion kini dibatasi ke "Info subtask QA" (status subtask QA); tidak ada perubahan perilaku aplikasi.
- E2E penuh `desktop-chromium` di branch ini sebelum perbaikan: 59 passed, 1 failed (test di atas).
- Gap: verifikasi browser E4 (HP/tablet/desktop, Light/Dark) belum dijalankan; notifikasi QA (DF-3) di PR terpisah.
