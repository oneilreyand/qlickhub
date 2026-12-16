# QLICKHUB-PRODUCT-MCP — Tahap 6: Release & Close

**Status:** Berjalan (`v1` enablement di Vercel Production pasca `P1a`–`P6`)
**Gerbang:** G6 — PO/Owner (menunggu penutupan bukti E4 UAT client Tier A)
**Applicable Policy IDs:** AI-013, AI-020, DOC-003, RELEASE-001, RELEASE-002

Seluruh irisan kode v1 (`P1a` #190, `P1b` #193, `P2` #194, `P3` #196, `P6` #197) telah masuk `main`
dan `mcp_oauth_store` (`92` migrasi Production) terpasang. Atas persetujuan Owner (`ok jalankan opsi a`,
2026-12-16), `MCP_OAUTH_ENABLED=true` diaktifkan pada Vercel Production (`https://qlickhub.vercel.app/mcp`)
untuk verifikasi runtime & UAT nyata client Tier A sebelum gerbang G5/G6 ditutup. Panduan koneksi
pengguna berada pada [setup.md](setup.md).

Rencana rollout bertahap (K2), setiap rilis melalui urutan: bukti disposable PostgreSQL → MCP
Inspector lokal → staging → UAT client Tier A (Tier B dicatat) → review keamanan dan QA →
persetujuan deploy → pilot tim terbatas → evaluasi sebelum rilis berikutnya.

| Rilis | Isi                                                               | Syarat masuk                                                                    |
| ----- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| v1    | OAuth, profil/Workspace, bantuan assign, preview, publish Planner | `P1a`–`P6` merged ke `main`, Production env aktif (`P4/P5`), G5/G6 pasca E4 UAT |
| v2    | Baca untuk semua role, ringkasan Leader, filter tools/list        | v1 dievaluasi; P7 Accepted                                                      |
| v3    | Tulis Developer dan QA dengan konfirmasi per write, MCP prompts   | ADR K3 Accepted; v2 dievaluasi; P8a/P8b Accepted                                |

Rencana recovery: matikan tool write per rilis atau endpoint MCP dan cabut grants terkait; UI/REST
normal tetap tersedia.
Pertahankan receipt/audit dan data Feature yang telah dipublish; rollback tidak menghapus data user.
Migration additive diverifikasi clean dan recovery-nya sebelum deployment. Rekonsiliasi timeout
memakai idempotency receipt, bukan mencoba key baru.

PR masa depan mengikuti tiered auto-merge. File auth, app wiring, migration/dependency, ADR/SSoT
termasuk kandidat Tier 2 menurut quality/tier2-paths.txt. Owner memasang owner-approved.
Merge ke main dapat memicu Production: cek kondisi host aktual dan persetujuan sebelum merge.
Dokumentasi draft sekarang tidak memberi izin deploy atau mengubah credential.

Tutup Feature hanya setelah seluruh AC memiliki evidence, verifier, QA/PO release decision,
metrik pilot dan link laporan. TODO tetap terbuka selama keputusan desain/implementasi belum selesai.
