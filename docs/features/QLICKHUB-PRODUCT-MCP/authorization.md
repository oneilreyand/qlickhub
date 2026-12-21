# QLICKHUB-PRODUCT-MCP — Authorization

**Status:** Disetujui
**Applicable Policy IDs:** DOC-005, AUTH-001, AUTH-002, AUTH-011, FLOW-007, AI-001, AI-013

Prinsip: tool MCP tidak pernah memberi hak melebihi REST/UI. Role mengacu membership Workspace;
global role, nama agent, dan metadata agent tidak memberi hak tambahan. Token audience/scope dan
membership/role terkini diperiksa setiap request; removal, role downgrade, dan revocation harus
diuji. Grant OAuth per pengguna, tidak memakai satu akun admin bersama. Kolom "Sumber" menunjuk
pemeriksaan route dan service di `origin/main` @ `e710d525`; aturan service lebih sempit daripada
route dan tetap berlaku.

## Matriks tool × role

| Tool / kelompok                                      | Owner/Admin                   | PO              | Developer                       | QA                              | Sumber pemeriksaan                                                         |
| ---------------------------------------------------- | ----------------------------- | --------------- | ------------------------------- | ------------------------------- | -------------------------------------------------------------------------- |
| Profil, Workspace, antrean, laporan saya             | Ya                            | Ya              | Ya                              | Ya                              | Principal OAuth + membership; `my-work-queue`, `/me/work-report`           |
| Baca Feature, subtask, AC, aktivitas                 | Ya                            | Ya              | Task terkait saja               | Task terkait saja               | `taskAccess.ts` (ADR-043): assignee, pelapor, atau subtask di Feature sama |
| Komentar                                             | Ya                            | Ya              | Ya                              | Ya                              | `POST comments`; edit/hapus hanya milik sendiri dan tidak lewat MCP        |
| Blocker: buka                                        | Ya                            | Ya              | Task terkait saja               | Task terkait saja               | `requireTaskReadAccess` + PIC member aktif                                 |
| Blocker: tutup                                       | Ya                            | Ya              | Pembuka atau PIC                | Pembuka atau PIC                | `taskBlockers.ts`                                                          |
| Kandidat assignee, cek bentrok                       | Ya                            | Ya              | Tidak                           | Tidak                           | `assignment-preview` Owner/Admin/PO; redaksi AUTH-011                      |
| Preview / publish grooming                           | Ya                            | Ya              | Tidak                           | Tidak                           | Feature Spec policy; Planner setiap call                                   |
| Release / reassign subtask                           | Ya                            | Ya              | Tidak                           | Tidak                           | `taskAssignment.ts`                                                        |
| Claim subtask open                                   | Tidak                         | Tidak           | Spesialisasi cocok              | Area QA                         | `claimTaskImpl` (ADR-038); 409 bila sudah di-claim                         |
| Ubah status subtask                                  | Ya, kecuali status subtask QA | Sama            | Assignee; tanpa Done            | Executor/reviewer sesuai aturan | `assertCanMutateTask` di `taskPolicy.ts`                                   |
| Centang AC subtask                                   | Penanggung jawab              | Tidak           | Penanggung jawab                | Tidak                           | `taskAcceptanceCheckService.ts`                                            |
| Review readiness                                     | Tidak                         | Tidak           | Ya                              | Ya                              | `readiness/reviews` dev, qa                                                |
| Bug: resolusi                                        | Tidak                         | Tidak           | Bug yang di-assign              | Tidak                           | `resolution-events` dev; `bugPolicy.ts`                                    |
| Bug: buat, triase, retest, reopen                    | Ya (buat, triase, reopen)     | Tidak           | `dev_finding` saja (`AUTH-013`) | Ya                              | `assertCanCreateBug`, `assertCanTriageBug`, `createRetestRun`, `reopenBug` |
| Test case, cycle, run, hasil, evidence               | Tidak                         | Tidak           | Tidak                           | Ya                              | `testManagementRoutes.ts` qa (`P8b`: `create_qa_test_cycle`, dll.)         |
| Ringkasan Leader                                     | Ya                            | Tidak           | Tidak                           | Tidak                           | `leaderPipeline.ts`, `leaderService.ts`: Owner/Admin                       |
| Beban poin/kapasitas orang lain                      | Ya (Leader)                   | Tidak (K9 = a)  | Tidak                           | Tidak                           | `personalCapacity.ts`: pemilik akun atau Owner/Admin Workspace sama        |
| Bug: baca (`list_my_bugs`, `list_bugs`, `get_bug`, retest, activity) [Wave 2 `S2`] | Ya | Ya | `AUTH-013` (assign/lapor/Feature readable) | Ya | `bugService.ts`, `bugPolicy.ts` `assertCanReadBug` |
| Bug: `triage-options` & `update_bug` [Wave 2 `S2`]   | Ya                            | Tidak           | `update_bug` (`status`/`resolutionNotes` assigned saja) | Ya | `bugPolicy.ts` (`assertCanTriageBug`, `assertCanUpdateBug`) |
| Task Links (`PO` vs `K10 = a` Dev) [Wave 2 `S3`]     | Baca & kelola                 | Baca & kelola   | Baca saja (`K10 = a`)           | Baca saja                       | `taskRoutes.ts` (`owner`/`admin`/`po` untuk mutasi link)                   |
| Tiket Support (`USER-TICKETS`) [Wave 2 `S7`]         | Baca, status, jadikan bug     | Tidak (tanpa PII di Hub bug saja) | Tidak (`tickets` bug tanpa PII saja) | Baca, status, jadikan bug | `ticketRoutes.ts`, `ADR-049` (role `support` diizinkan khusus modul tiket) |
| Sign-off, rilis, governance, delete, anggota, deploy | Tidak lewat MCP               | Tidak lewat MCP | Tidak lewat MCP                 | Tidak lewat MCP                 | K6; tetap di UI                                                            |

Modul [USER-TICKETS](../../features/USER-TICKETS/README.md) (`role support`) kini berstatus `Active` (`PR #170`, 2026-12-13); tool tiket `support` diimplementasikan di Wave 2 **`S7` (`P16`)**, sedangkan metrik `TICKET-SLA` / integrasi eksternal tetap menunggu program `BUG-INTAKE-SLA`. Seluruh tool `QA-KPI-DATA` (`KD-P2`/`KD-P3`) mematuhi pagar `AI-021`.

## Visibilitas tool & prompt (`K4`, `K8`)

`tools/list` dan `prompts/list` menampilkan gabungan tool serta prompt yang diizinkan oleh role user
di seluruh Workspace aktif non-arsip miliknya (`deriveMcpRoleCapabilities`). Pengguna **`support`-only**
pada Workspace aktif hanya memperoleh `3` tool dasar ditambah `5` tool tiket `USER-TICKETS` (`list_tickets`,
`get_ticket`, `create_ticket`, `update_ticket_status`, `add_ticket_note`; tanpa `convert_ticket_to_bug`
atau `link_ticket_bug`, tanpa tool non-tiket, dan `prompts: []`). Pengguna pada **Workspace terarsip saja**
menerima `0` tool write & `prompts: []`. Setiap tool call tetap diperiksa
secara real-time terhadap role & status arsip PostgreSQL pada Workspace yang diminta. Karena endpoint
`/mcp` berjalan stateless HTTP (`responseMode: 'json'` di [mcpRoutes.ts](../../../apps/api/src/modules/mcp/mcpRoutes.ts)),
[mcpServerFactory.ts](../../../apps/api/src/modules/mcp/mcpServerFactory.ts) mengiklankan
`tools.listChanged = false` dan `prompts.listChanged = false`; setelah perubahan role Workspace, client
melakukan reconnect/refresh untuk memperbarui daftar UI tool/prompt sementara pemeriksaan akses per
call sudah langsung berlaku (`AC-9.2`).

## Konfirmasi write dan batas pembuktian (K3)

Setiap write menampilkan ringkasan dan menunggu konfirmasi eksplisit user di agent. Backend tidak
memverifikasi isi percakapan. Prompt injection atau client yang auto-approve tidak dapat dicegah
hanya dengan tool annotation; metadata tool harus jujur (read-only vs mutasi), dan ADR/SSoT perlu
menyatakan batas ini sebelum Build. Semua payload adalah input tak tepercaya. Setiap write mencatat
actor agent, user pemilik grant, dan channel `mcp` (ADR-036). Lihat [solution.md](solution.md).
