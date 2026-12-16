# Qlick Hub MCP — Panduan Koneksi Production (`v1` Planner)

**Status:** Aktif untuk pilot UAT (`https://qlickhub.vercel.app/mcp`; `MCP_OAUTH_ENABLED=true` pada `P4/P5`)
**Last reviewed:** 2026-12-16

Semua anggota tim terhubung ke Qlick Hub dari client MCP pilihannya menggunakan akun Qlick Hub
masing-masing lewat OAuth 2.1 (`PKCE S256` + CIMD / DCR). Hak akses setiap tool selalu mengikuti
membership Workspace akun tersebut (`K4`), bukan identitas agent atau device.

- **Endpoint MCP Production:** `https://qlickhub.vercel.app/mcp`
- **Authorization Server OAuth 2.1:** `https://qlickhub.vercel.app/oauth`
- **Scope wajib:** `mcp`

## Client Tier A (teruji alur OAuth CIMD & streamable HTTP)

### Antigravity Desktop / IDE

Menu agent (`…`) → **MCP Servers** → **Manage MCP Servers** → **View raw config**, lalu gabungkan entri
berikut ke dalam `mcpServers` tanpa menimpa server lain yang sudah ada:

```json
{
  "mcpServers": {
    "qlickhub": {
      "url": "https://qlickhub.vercel.app/mcp"
    }
  }
}
```

- Gunakan key `url` untuk transport Streamable HTTP (`serverUrl` hanya legacy key).
- Pada dokumentasi kustomisasi Antigravity, file config global berada di `~/.gemini/config/mcp_config.json`
  (atau `plugins/<plugin_name>/mcp_config.json`). Dukungan file workspace lokal `.agents/mcp_config.json`
  tergantung versi Antigravity; gunakan menu **Manage MCP Servers** di UI untuk memastikannya terbaca.
- Setelah menyimpan config, klik **Authenticate / Connect** dan selesaikan login akun Qlick Hub + consent di browser.

[Dokumentasi resmi Antigravity MCP](https://antigravity.google/docs/mcp).

### Claude (Web / Desktop) dan Claude Code CLI

- **Claude Web / Desktop:** Buka **Customize → Connectors** → tambah custom connector dengan URL
  `https://qlickhub.vercel.app/mcp`, lalu klik **Connect** dan login dengan akun Qlick Hub Anda.
  _(Pada paket Team/Enterprise, admin organisasi menambahkan connector lebih dulu lalu tiap anggota Connect masing-masing.)_
- **Claude Code CLI:**

```sh
claude mcp add --transport http qlickhub https://qlickhub.vercel.app/mcp
```

Lalu jalankan login interaktif (`/mcp` → pilih `qlickhub` → Authenticate lewat browser).

[Panduan resmi Claude Custom Connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

### Codex CLI / Desktop

```sh
codex mcp add qlickhub --url https://qlickhub.vercel.app/mcp
codex mcp login qlickhub
```

Untuk Codex App / IDE, tambahkan server Streamable HTTP pada **Settings → MCP servers** dengan URL
`https://qlickhub.vercel.app/mcp`, lalu klik **Authenticate**.

[Dokumentasi resmi Codex MCP](https://learn.chatgpt.com/docs/extend/mcp).

## Client Tier B: OpenCode dan Gemini CLI (belum diuji di Qlick Hub)

Kedua client berikut mendokumentasikan dukungan remote MCP HTTP/OAuth pada dokumentasi vendornya,
tetapi belum diverifikasi end-to-end terhadap Qlick Hub sehingga tidak diklaim teruji pada rilis v1:

- OpenCode: tambahkan `https://qlickhub.vercel.app/mcp` pada konfigurasi MCP remote ([dokumentasi resmi OpenCode](https://opencode.ai/docs/mcp-servers)).
- Gemini CLI: tambahkan `https://qlickhub.vercel.app/mcp` pada pengaturan MCP server ([dokumentasi resmi Gemini CLI](https://geminicli.com/docs/tools/mcp-server/)).

Hasil uji nyata di client mana pun dicatat di [testing.md](testing.md) dan [release.md](release.md).

## Katalog Tool v1 & Instruksi Grooming Bersama

Saat login sebagai **Owner / Admin / PO** di minimal satu Workspace aktif non-arsip, client menerima **10 tool**:
`get_my_profile`, `list_my_workspaces`, `get_my_work_queue`, `list_my_planner_workspaces`,
`list_feature_folders`, `get_feature_spec`, `find_available_assignees`, `check_assignment_conflict`,
`preview_groomed_feature`, dan `publish_feature`. Anggota **Developer / QA** hanya menerima **3 tool read bersama** (`K4`).

Template prompt instruksi bersama untuk client yang belum memakai MCP prompts:

```text
Bantu grooming Feature di Qlick Hub sampai Plan, PRD, Requirement, AC, dan Subtask lengkap.
Ambil daftar Workspace & Folder dari tool Qlick Hub, cek kandidat & bentrok assignee (find_available_assignees / check_assignment_conflict), lalu jalankan preview_groomed_feature dan tampilkan ringkasan final.
Jangan panggil publish_feature sebelum saya memberi perintah eksplisit "publish ke Qlick Hub".
Jika publish timeout, periksa Feature di Workspace atau ulangi panggilan menggunakan idempotencyKey yang sama persis.
```

## Batas Keamanan & Pemulihan

- Login OAuth hanyalah grant koneksi pribadi (token access/refresh di-hash di database dan tidak memakai slot web session Qlick Hub). Jangan pernah menaruh password, token, atau secret di prompt maupun repositori.
- `publish_feature` bersifat atomik dan membutuhkan konfirmasi eksplisit di percakapan client (`K3 = a`). UI dan API REST normal tetap berjalan terpisah.
- **Pemulihan darurat:** Set `MCP_OAUTH_ENABLED=false` pada environment Production Vercel lalu redeploy jika endpoint `/mcp` perlu dinonaktifkan segera; seluruh Feature/Task yang sudah terbit tetap aman dan tersimpan di database.
