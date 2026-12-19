# DELIVERY-FLOW-MODERNIZATION — Design Exports

**Status:** Draft — diekspor 2026-12-19; menunggu keputusan Owner di [plan](../../DELIVERY_FLOW_MODERNIZATION_PLAN.md) §5
**Policy:** `DOC-007` ([ADR-037](../../../adr/ADR-037-DESIGN-ASSET-WORKFLOW.md))
**Sumber kerja:** canvas Design "Alur delivery — tarik kembali, perubahan scope, Rilis berversi" (privat, bukan acuan resmi):
https://claude.ai/artifact/U6AFNzWYJmuJVdZMLATB9C
**Sumber di repo:** [`source/`](source/canvas.json) — artboard `.dc.html` dan index canvas
**Acuan resmi:** gambar WebP di folder ini, setelah plan dan PRD per fase disetujui

Gambar dirender lokal dari `source/*.dc.html` dengan Chromium/Playwright memakai
`source/render-export.mjs` (salinan dari `work-visibility/design/source/`), lalu dikonversi ke WebP
(kualitas 82). Semua nama, angka, versi, dan tanggal di layar adalah contoh.

| File                                    | Artboard canvas                               | Fase plan      | Desktop 1240 | HP 390        |
| --------------------------------------- | --------------------------------------------- | -------------- | ------------ | ------------- |
| `01-dev-tarik-kembali.webp`             | A1 · Developer — Tarik kembali sebelum review | A1             | Ada          | Ikuti pola HP |
| `02-qa-mulai-review.webp`               | A1/A2 · QA — Mulai review dan umur antrean    | A1, A2, F4     | Ada          | Ikuti pola HP |
| `03-po-ubah-ac-setelah-dikerjakan.webp` | F1/B1 · PO — Ubah AC setelah dikerjakan       | F1, F2, B1, B2 | Ada          | Ikuti pola HP |
| `04-dev-scope-berubah.webp`             | F2/F3 · Developer — Scope berubah             | F2, F3         | Ada          | Ikuti pola HP |
| `05-rilis-daftar.webp`                  | C1 · Halaman Rilis                            | C1, C2         | Ada          | Ikuti pola HP |
| `06-rilis-detail-versi.webp`            | C2/C4 · Detail Rilis berversi                 | C2, C3, C4     | Ada          | Ikuti pola HP |
| `07-rilis-di-production.webp`           | G6 · Rilis — Di Production                    | G6, G7         | Ada          | Ikuti pola HP |
| `08-rilis-catat-deploy.webp`            | G3/G4 · Staging lulus → Catat deploy          | G1–G4          | Ada          | Ikuti pola HP |
| `09-smoke-test-produksi.webp`           | G5 · Smoke test produksi + rollback/hotfix    | G2, G5         | Ada          | Ikuti pola HP |
| `10-leader-hub-alur-delivery.webp`      | A2/D3/F5 · Leader Hub — antrean, scope, rilis | A2, D3, F5     | Ada          | Ikuti pola HP |

Pola HP: Sidebar menjadi menu di atas, kolom kanan turun ke bawah, tabel lebar bergulir horizontal.
Varian Dark belum dibuat; ikuti pemetaan Light → Dark di
[SIMPLE-UI-DELIVERY-FLOW/design](../../../features/SIMPLE-UI-DELIVERY-FLOW/design/README.md) dan ADR-034.

## Belum didesain

- E1 halaman Tiket lintas Workspace (ikuti pola filter "Semua workspace" di Bug Hub).
- A3 review berbasis risiko (menunggu data A1).
- D1–D2 tautan PR/CI dan event deploy dari pipeline (ditunda, belum ada pipeline).
- Form UAT staging (siklus uji bertipe UAT memakai layar siklus uji yang ada) dan pengaturan environment per Workspace.
- G8 Rilis sebagian: tarik Feature dari Rilis (sebelum deploy) dan pilihan Tahan Feature saat smoke gagal.
- State Loading, Empty, Error, dan Permission denied untuk setiap layar.

## Ekspor ulang

Jalankan dari root repository setelah `source/` diperbarui dari canvas:

```bash
node docs/plans/delivery-flow-modernization/design/source/render-export.mjs \
  docs/plans/delivery-flow-modernization/design/source/Smoke.dc.html /tmp/09-smoke-test-produksi.png 1240 900
cwebp -q 82 /tmp/09-smoke-test-produksi.png -o docs/plans/delivery-flow-modernization/design/09-smoke-test-produksi.webp
```

Ekspor ulang hanya layar yang berubah, dan hanya saat gerbang (G2 atau revisi yang disetujui),
bukan setiap iterasi canvas.
