# QLICKHUB-PRODUCT-MCP — Tahap 1: Decision Snapshot

**Status:** Disetujui
**Gerbang:** G1 — disetujui Owner 2026-12-15 (`ADR-051` & `ADR-052` Accepted) & 2026-12-17 (Wave 2 `pilih b`)
**Applicable Policy IDs:** AI-001, AI-006, AI-011, AI-021, DOC-002, SDLC-001

## Kondisi dan opsi

[ADR-036](../../adr/ADR-036-FEATURE-SPEC-REQUIRED-FIELDS-AND-AGENT-READY-WRITES.md)
dan [service saat ini](../../../apps/api/src/modules/featureSpecs/featureSpecService.ts)
menyediakan fondasi, tetapi belum transport MCP/OAuth. Create, saveSection, dan Apply saat ini
mempunyai transaksi terpisah. Idempotensi Apply saja tidak mencegah duplikasi root ketika
seluruh publish diulang.

| Opsi                                          | Pro                                                                                       | Kontra dan recovery                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A: preview + publish satu payload grooming    | Satu instruksi publish; transaksi dan deduplikasi seluruh hierarchy dapat dirancang jelas | Perlu orchestration bersama service dan idempotensi sejak root dibuat     |
| B: agent memanggil create/save/Apply terpisah | Lebih dekat endpoint saat ini; mudah melanjutkan draft                                    | Dapat meninggalkan root/draft parsial; retry create perlu desain tambahan |
| 0: tetap manual lewat UI                      | Tidak menambah auth/transport                                                             | Tetap perlu menyalin hasil grooming                                       |

Rekomendasi A. Publish menggunakan primitive persistence/policy yang sama dengan UI dalam satu
transaksi, bukan membuat implementasi business rule paralel. Ekstraksi primitive transaction-aware
mungkin diperlukan; tentukan batas setelah inspeksi detail pada phase publish.

## Pilihan pengguna dan batas pembuktian

Owner memilih konfirmasi eksplisit di agent, tanpa approval grant sekali-pakai di Qlick Hub.
Client menampilkan ringkasan sebelum publish. Backend memverifikasi credential, scope, role, data,
dan idempotency; backend tidak dapat membuktikan sendiri bahwa user benar-benar mengucapkan
konfirmasi di percakapan. Metadata konfirmasi dari agent bukan bukti independen.

[Architecture §6D](../../1_ARCHITECTURE.md#d-batasan-tata-kelola-ai-ai-governance)
dan [POLICY_REGISTRY.md](../../POLICY_REGISTRY.md) (`AI-001`) telah disinkronkan pada 2026-12-15
melalui [ADR-052 (Accepted)](../../adr/ADR-052-MCP-AGENT-CONFIRMATION-AND-AI-001.md) untuk publish v1
dan write terbatas Developer/QA v3 (`K3 = a`), sambil mempertahankan daftar larangan permanen `K6`
(`AI-013`) dan audit trail `actor = agent`, `via = 'mcp'`.

## Keputusan arsitektur & tindak lanjut pra-Build

Arsitektur teknis OAuth (`oidc-provider` + PostgreSQL store ber-RLS + CIMD/DCR hybrid) dan hosting
Express resmi diterima melalui [ADR-051 (Accepted)](../../adr/ADR-051-MCP-OAUTH-SERVER-AND-HOSTING.md)
berdasarkan hasil S0 ([laporan spike](../../reports/QLICKHUB_MCP_SPIKE_REPORT_2026-11-18.md)),
hardening P0 & UAT lokal ([laporan UAT lokal](../../reports/QLICKHUB_MCP_LOCAL_UAT_2026-12-15.md)),
serta UAT live Vercel Preview HTTPS ([laporan UAT Preview S3](../../reports/QLICKHUB_MCP_PREVIEW_UAT_2026-12-15.md)).
Tabel berikut mencatat keputusan final serta pekerjaan implementasi wajib yang masuk **G3 Breakdown**:

| Topik                     | Keputusan (`ADR-051` / `ADR-052` Accepted)                                                                                                                        | Yang diselesaikan saat G3 / Build v1–v3                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| OAuth & store             | `oidc-provider` + PostgreSQL store ber-RLS (`DATA-007`), `signingJwk`/`cookieSecret` fail-closed, anti-CSRF, consent anti-spoofing, strip `jti`, `logging: false` | Migrasi tabel resmi non-spike + cleanup baris `expires_at`; pantau pembaruan `draft-03` CIMD                                              |
| Rate limiting             | Limiter khusus `/mcp` & `/oauth` aktif di Preview dan Production                                                                                                  | Ganti `MemoryStore` spike ke **store PostgreSQL terdistribusi** lintas instance Vercel sebelum rilis Production                           |
| Registrasi client         | Hybrid CIMD + DCR dengan PKCE `S256`-only dan validasi `iss`/`aud`                                                                                                | Antigravity Desktop, Claude Code CLI, & Codex CLI lulus di Preview HTTPS; verifikasi Claude Web (`claude.ai`) & Tier B saat Staging rilis |
| Hosting MCP               | Dalam Express API (`/mcp`, Streamable HTTP stateless + rewrite `.well-known`)                                                                                     | Proven pada Vercel `hnd1` (`get_my_profile` p50 `157–159 ms`, p95 `173–187 ms`)                                                           |
| Governance write & Tier 2 | `ADR-052` (`K3 = a` + daftar larangan `K6`) + `apps/api/src/modules/mcp/**` masuk `quality/tier2-paths.txt`                                                       | Enforce archived Workspace check di service layer saat tool write aktif                                                                   |

Kompatibilitas UI/REST existing tetap dipertahankan tanpa perubahan perilaku non-MCP.

## Perluasan ke semua role (2026-11-18)

Sumber: [rencana perluasan](../../plans/QLICKHUB_MCP_ALL_ROLES_PLAN.md). Pada chat 2026-11-18 Owner
memilih seluruh rekomendasi K1–K8 di bawah. Pilihan ini mengarahkan isi dokumen; G1 tetap belum
disetujui dan tidak ada policy yang diaktifkan.

| ID  | Keputusan                       | Alternatif (pro / kontra)                                                                                                                                                                                                                                  | Pilihan Owner                                    |
| --- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| K1  | Struktur dokumen                | A: perluas Feature ini — satu katalog, authorization, dan auth/transport (DOC-005); Feature membesar tetapi dipecah per phase. B: Feature baru — terpisah, tetapi auth/transport ditulis dua kali.                                                         | A                                                |
| K2  | Urutan rilis                    | A: v1 Planner (publish + bantuan assign), v2 baca semua role + Leader, v3 tulis Dev/QA — risiko kecil, nilai cepat. B: baca dan tulis sekaligus — satu rilis, WRA lebih tinggi.                                                                            | A                                                |
| K3  | Batas AI-001 untuk write Dev/QA | a: konfirmasi eksplisit di agent per write, diaudit sebagai actor agent + channel mcp; backend tidak dapat membuktikan konfirmasi. b: agent membuat draft, user Apply di UI — paling aman, tetap membuka aplikasi. c: baca saja — nilai kecil.             | a, dicatat di ADR yang sama dengan Apply publish |
| K4  | Visibilitas tool                | A: tools/list difilter gabungan role user di semua Workspace + cek ulang setiap call; perubahan role memerlukan tools/list_changed yang dukungannya diuji per client. B: tampilkan semua, tolak saat call — sederhana, agent mudah mencoba tool terlarang. | A                                                |
| K5  | Developer menautkan PR          | a: komentar atau evidence link yang sudah ada — tanpa perubahan authorization. b: buka POST links untuk Developer — perlu ADR dan Tier 2.                                                                                                                  | a; b menjadi keputusan K10                       |
| K6  | Daftar tidak pernah lewat MCP   | Ya: sign-off, keputusan rilis, governance, delete, anggota/role, deploy tetap di UI dengan jejak manusia (arah AI-013). Tidak: fleksibel, bertentangan dengan AI-013.                                                                                      | Ya                                               |
| K7  | Client target                   | Tier A: Claude, Codex, Antigravity. Tier B: OpenCode, Gemini CLI — ditulis "akan diuji", tidak diklaim kompatibel.                                                                                                                                         | Tier A + B                                       |
| K8  | Instruksi perilaku per role     | A: MCP prompts dari server — satu sumber untuk semua client; dukungan prompts per client diuji. B: file instruksi per client — menyalin aturan ke banyak tempat.                                                                                           | A; setup.md cukup menautkan                      |

### Keputusan tambahan K9 dan K10

| ID  | Keputusan                                   | Fakta                                                                                                                                                                                                                                                                                                             | Alternatif                                                                                                                                                                          |
| --- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K9  | PO melihat beban poin/kapasitas saat assign | Kapasitas pribadi hanya dapat dibaca pemilik akun atau Owner/Admin Workspace yang sama ([personalCapacity.ts](../../../apps/api/src/modules/capacity/internal/personalCapacity.ts)); beban poin vs kapasitas hanya di Leader (Owner/Admin). Timeline dan assignment-preview untuk PO tidak memuat poin atau cuti. | a: PO hanya melihat bentrok tanggal + spesialisasi (tanpa perubahan). b: ringkasan beban dalam persen untuk PO saat assign — perubahan authorization/kontrak, perlu ADR dan Tier 2. |
| K10 | Developer menambah tautan Task              | POST links hanya Owner/Admin/PO ([taskRoutes.ts](../../../apps/api/src/modules/tasks/taskRoutes.ts)).                                                                                                                                                                                                             | a: tetap; PR lewat komentar/evidence. b: buka untuk assignee Developer — perlu ADR.                                                                                                 |

Pilihan Owner (chat 2026-11-18): **K9 = a** — PO tidak melihat beban poin/kapasitas orang lain; bantuan
assign untuk PO hanya spesialisasi dan bentrok tanggal. Beban poin tetap hanya untuk Owner/Admin di
Leader. **K10 = a** — Developer tidak menambah tautan Task; link PR ditulis sebagai komentar. Tidak ada
perubahan authorization.

Keputusan terbuka v1 (OAuth server, registrasi client, hosting, privacy, rate limit, semantik
publish) di atas telah diselesaikan melalui build `P1a`–`P9`.

## Perluasan Wave 2 (`P10`–`P16`, keputusan Owner 2026-12-17 `pilih b`)

| Topik | Alternatif | Keputusan Owner (`pilih b`, 2026-12-17) |
| --- | --- | --- |
| Struktur & urutan pengerjaan (`WRA 13/16` keseluruhan) | A: satu PR besar sekaligus vs B: perluas `QLICKHUB-PRODUCT-MCP` menjadi 7 vertical slice (`S1`–`S7` / `P10`–`P16`, tiap PR `WRA ≤ 8/16`), mulai dokumen G0–G3 lalu `S1` & `S2` | **Pilih B (`S1`–`S7` bertahap)** sesuai `SDLC-001`/`AI-002` & PR Tier 2 `AI-020` |
| Task Links (`POST/PATCH/PUT` vs `GET`) | A: buka tulis link untuk PO/Owner/Admin (sesuai REST), Dev tetap comment-only (`K10 = a`) vs B: semua role read-only | **Pilih A** — `PO`/`Owner`/`Admin` boleh kelola link Task (`S3`); `K10 = a` Dev tidak berubah |
| Task, Feature Spec sections, Folder, Req/AC, Brief, & QA Docs (`S3`–`S4`) | A: ikuti hak REST penuh per role dengan konfirmasi eksplisit `K3 = a` & audit `actor=agent, via=mcp` vs B: sebagian read-only | **Pilih A** — konsisten `K3 = a` dan service policy REST |
| Batas teknis stateless `/mcp` di Vercel | Upload raw binary lampiran `15 MB`, import CSV/Google Sheet OAuth eksternal, `qrisSandbox`, dan stateful SSE/`MCP Resources` (`listChanged`) membutuhkan batas/desain lain | **Tunda dari batch ini** — lampiran cukup read metadata (`list_task_attachments`) di `S6`; upload binary/import/SSE dipisah ke kajian khusus bila diperlukan |
| Tiket Support (`USER-TICKETS`) & irisan `QA-KPI-DATA` | [USER-TICKETS](../../features/USER-TICKETS/README.md) sudah `Active` (`PR #170`); sementara [QA-KPI-DATA](../../features/QA-KPI-DATA/breakdown.md) sudah menjadwalkan `update_bug_kpi_fields`, `mark_prd_received`, `mark_prd_reviewed` (`KD-P2`) & `list_releases`, `get_release` (`KD-P3`) | **Sertakan Support Tickets (`S7`)** & **biarkan 5 tool `QA-KPI-DATA` tetap di PR `QA-KPI-DATA`** agar tidak bentrok (`AI-021`) |
