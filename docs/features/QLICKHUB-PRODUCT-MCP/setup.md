# Qlick Hub MCP — Panduan setup yang direncanakan

**Status:** Draft — endpoint belum tersedia; langkah belum diuji terhadap Qlick Hub
**Last reviewed:** 2026-12-15

Semua anggota memakai akun Qlick Hub sendiri. URL berikut placeholder, bukan layanan live:
https://YOUR-QLICKHUB-API/mcp. Host final dan kompatibilitas OAuth diputuskan sebelum staging.

## Codex

Tambah server Streamable HTTP di Settings → MCP servers, masukkan URL, lalu Authenticate.
Alternatif CLI setelah server tersedia:

```sh
codex mcp add qlickhub --url https://YOUR-QLICKHUB-API/mcp
codex mcp login qlickhub
```

[Dokumentasi resmi Codex](https://learn.chatgpt.com/docs/extend/mcp).

## Claude

Claude Web/Desktop: tambah custom connector lewat Customize → Connectors dan masukkan URL.
Pada Team/Enterprise, admin organisasi menambahkan connector dahulu, setiap user kemudian Connect
dan login sendiri. Remote connector menghubungi server dari cloud Anthropic; endpoint harus
dapat dijangkau dari sana. Nama menu dapat berubah; periksa panduan vendor saat UAT.

Claude Code mempunyai konfigurasi MCP tersendiri; onboarding Code belum diverifikasi di rencana
ini dan tidak boleh dianggap otomatis mengikuti pengaturan Claude Web/Desktop.

[Panduan resmi Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

## Antigravity IDE / CLI

IDE: menu agent … → MCP Servers → Manage MCP Servers → View raw config.
Gabungkan entri berikut ke mcpServers; jangan menimpa konfigurasi server yang sudah ada:

```json
{
  "mcpServers": {
    "qlickhub": {
      "url": "https://YOUR-QLICKHUB-API/mcp"
    }
  }
}
```

Gunakan key `url` untuk transport Streamable HTTP; `serverUrl` hanya diterima sebagai _legacy key_
pada dokumentasi customization bawaan Antigravity. Panduan kustomisasi bawaan Antigravity
mencantumkan `~/.gemini/config/mcp_config.json` (global) dan `plugins/<plugin_name>/mcp_config.json`
(plugin). Dukungan `.agents/mcp_config.json` sebagai Workspace config belum terkonfirmasi di panduan
bawaan tersebut dan **wajib diverifikasi** pada versi Antigravity IDE/App saat pilot UAT. OAuth DCR
dapat menangani registrasi otomatis; bila tidak tersedia, pre-registered client perlu dikonfigurasi
sesuai callback vendor. Authenticate lewat pengaturan client dan selesaikan login browser; ikuti
prompt kode jika muncul. Antigravity App menyediakan Settings → Customizations untuk pengelolaan
MCP; jalur custom server per versi harus diverifikasi pada pilot, jangan menyimpulkan bahwa tombol
Store memasang Qlick Hub.

[Dokumentasi resmi Antigravity](https://antigravity.google/docs/mcp).

## Client Tier B: OpenCode dan Gemini CLI (belum diuji)

Keduanya mendukung server MCP remote menurut dokumentasi vendor. Sintaks konfigurasi, alur OAuth,
dan dukungan prompts/tools/list_changed belum diverifikasi terhadap Qlick Hub; jangan anggap
kompatibel sebelum hasil UAT tercatat di testing.md.

- OpenCode: tambahkan server remote ke konfigurasi MCP OpenCode, lalu jalankan alur autentikasi
  yang disediakan. [Dokumentasi resmi OpenCode](https://opencode.ai/docs/mcp-servers).
- Gemini CLI: tambahkan server HTTP ke pengaturan MCP Gemini CLI, lalu autentikasi lewat perintah
  MCP di CLI. [Dokumentasi resmi Gemini CLI](https://geminicli.com/docs/tools/mcp-server/).

Client MCP lain dapat dicoba dengan URL yang sama; hasilnya dicatat sebagai Tier B.

## Instruksi per role

Instruksi perilaku per role (grooming, kerjakan subtask, uji AC) direncanakan sebagai MCP prompts
dari server (K8), sehingga isinya sama di semua client dan tidak disalin ke file instruksi per
client. Bila client belum mendukung prompts, gunakan instruksi bersama di bawah untuk grooming.

## Instruksi grooming bersama

```text
Bantu grooming Feature sampai Plan, PRD, Requirement, AC, dan Subtask lengkap.
Gunakan Workspace dan Folder dari Qlick Hub, tampilkan preview dan ringkasan final.
Jangan publish sebelum saya memberi perintah eksplisit “publish ke Qlick Hub”.
Jika publish timeout, periksa hasil atau ulangi dengan idempotency key yang sama.
```

Setelah terhubung, uji identitas dan Workspace dahulu. Login OAuth adalah grant koneksi;
konfirmasi publish tetap di agent, tanpa approval code/link tambahan Qlick Hub.
Client mungkin tetap meminta izin pemanggilan tool sesuai pengaturannya.
Jangan menaruh password, access/refresh token, atau secret di prompt/repository.
Hasil uji login/preview/publish per client dicatat di testing.md, saat ini belum ada.
Setiap anggota memakai akun sendiri; tool yang tampil mengikuti role-nya (lihat authorization.md).
