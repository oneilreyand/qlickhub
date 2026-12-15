# ADR-052 — Semantik Konfirmasi Agent MCP terhadap Batas AI-001 dan K3

- **Status:** Accepted — disetujui Owner pada 2026-12-15 bersama sinkronisasi `docs/1_ARCHITECTURE.md` §6D dan `docs/POLICY_REGISTRY.md` (`AI-001`)
- **Date:** 2026-12-15
- **Decision owner:** Owner
- **Feature:** [QLICKHUB-PRODUCT-MCP](../features/QLICKHUB-PRODUCT-MCP/README.md)
- **Applicable Policy IDs:** `AI-001`, `AI-006`, `AI-013`, `AUTH-001`, `AUTH-002`, `FLOW-007`, `DATA-001`

## Context

[Architecture §6D](../1_ARCHITECTURE.md#d-batasan-tata-kelola-ai-ai-governance) dan `AI-001` di [Policy Registry](../POLICY_REGISTRY.md) menetapkan bahwa setiap kapabilitas AI hanya menghasilkan draf usulan (_cited draft_) dan dilarang keras melakukan mutasi data produksi secara otomatis atau otonom tanpa tindakan eksplisit (_Apply action_) dari pengguna terautentikasi.

Pada perencanaan `QLICKHUB-PRODUCT-MCP` ([solution.md](../features/QLICKHUB-PRODUCT-MCP/solution.md)), Owner memilih arah berikut:

1. **Publish v1:** agent memanggil preview lalu satu instruksi `publish` setelah menampilkan ringkasan dan menerima konfirmasi di percakapan agent, tanpa grant UI sekali-pakai terpisah di Qlick Hub (opsi A).
2. **Write Developer dan QA v3 (`K3 = a`):** tool tulis berbatas role (claim, update status, centang Acceptance Criterion, catat hasil test/bug) dijalankan setelah konfirmasi eksplisit di agent per mutasi, lalu diaudit sebagai actor `agent` dan kanal `via: 'mcp'`.

[Audit 2026-12-14](../reports/QLICKHUB_MCP_AUDIT_2026-12-14.md) mencatat dua risiko tata kelola dan keamanan yang belum ditutup dalam SSoT aktif:

- Secara teknis, backend memverifikasi token OAuth user dan argumen request, tetapi **tidak dapat membuktikan secara independen** bahwa pengguna manusia benar-benar menyetujui mutasi tersebut di dalam percakapan client agent.
- Risiko **prompt injection** dan **confused deputy** muncul apabila konten tak tepercaya yang dibaca agent (komentar, deskripsi task, laporan bug) memengaruhi LLM untuk memanggil tool tulis atas nama token user.

## Decision

1. **Klarifikasi Delegated User Action untuk Jalur MCP:**
   Pemanggilan tool publish v1 (memakai primitive transaksional idempoten setara [ADR-036](ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md)) dan write terbatas Developer/QA v3 (`K3 = a`) diakui sebagai aksi delegasi pengguna di bawah `AI-001` ([Architecture §6D](../1_ARCHITECTURE.md#d-batasan-tata-kelola-ai-ai-governance)) **hanya apabila** seluruh kondisi berikut terpenuhi:
   - Permintaan datang melalui token OAuth pribadi pengguna yang sedang terautentikasi dengan scope `mcp`.
   - Keanggotaan Workspace aktif (`AUTH-001`), role dan ownership policy (`AUTH-002`), kelengkapan field server-side (`ADR-036`), status Workspace aktif (tidak terarsip), dan kunci idempotency diverifikasi ulang oleh backend pada setiap tool call.
2. **Daftar Terlarang Permanen via MCP (`K6`):**
   Aksi berisiko tinggi dan gate resmi produk **tidak pernah dibuka** lewat MCP dan wajib tetap dieksekusi langsung oleh manusia di Qlick Hub (`AI-013`): sign-off QA, keputusan rilis, perubahan kebijakan/governance, penghapusan permanen, pengelolaan anggota atau role Workspace, serta deployment/migrasi.
3. **Batas Kejujuran Bukti & Jejak Audit:**
   - Setiap mutasi via MCP wajib tercatat pada audit trail (`task_activity` atau event audit kanonis setara) dengan penanda actor `agent`, `via: 'mcp'`, dan identitas user pemilik token OAuth.
   - Metadata konfirmasi dari client agent dicatat hanya sebagai konteks tambahan dan **tidak pernah diklaim** sebagai bukti independen bahwa user mengklik/mengetik konfirmasi.
4. **Mitigasi Prompt Injection & Jalur Cadangan `K3 = b`:**
   - Tool MCP wajib memisahkan metadata read-only vs mutating (`readOnlyHint` / `destructiveHint` atau ekuivalen spesifikasi) dan panduan setup mempertahankan mode konfirmasi client-side (default Ask sebelum menulis).
   - Konten domain tak tepercaya tidak pernah dipercaya untuk melewati validasi atau policy server. Apabila saat evaluasi keamanan v3 suatu aksi write dinilai melampaui toleransi risiko konfirmasi client saja, Owner tetap dapat mengembalikan aksi tersebut ke opsi `K3 = b` (agent menyusun intent/draft, user melakukan Apply di UI Qlick Hub) sebelum kode v3 diaktifkan.

## Alternatives and consequences

- **Alternatif `K3 = b` (Draft lewat agent, eksekusi final di UI Qlick Hub):** Mematuhi tafsir literal paling ketat atas `AI-001` dan meredam risiko _prompt injection_, namun mengharuskan Developer dan QA bolak-balik membuka aplikasi untuk setiap pembaruan status atau centang AC.
- **Alternatif `K3 = c` (MCP read-only penuh):** Mengeliminasi seluruh risiko mutasi, namun meniadakan nilai tambah grooming publish dan pembaruan progres langsung dari agent.
- **Konsekuensi:** `docs/1_ARCHITECTURE.md` §6D dan `docs/POLICY_REGISTRY.md` (`AI-001`) telah disinkronkan pada saat persetujuan ADR ini. Jalur delegasi ini berlaku **khusus** pada endpoint MCP resmi setelah Build P3/P8 disetujui G3 dan lulus verifier G5; AI dalam aplikasi web maupun agent tetap dilarang melakukan mutasi otonom tanpa token OAuth pengguna dan pembatasan peran backend.
