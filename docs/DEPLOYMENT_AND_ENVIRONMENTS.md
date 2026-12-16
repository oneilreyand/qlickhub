# Deployment & Environments — Qlick Hub

**Status:** Active operational guide  
**Owner:** Engineering  
**Last reviewed:** 2026-11-03  
**Applicable Policy IDs:** `DOC-001`, `DOC-004`, `DATA-001`

Panduan ini adalah pintu masuk operasional untuk menjalankan Qlick Hub secara lokal serta
merilisnya ke Vercel Preview dan Production. Kebijakan domain, keamanan, data, dan pengujian
tetap mengikuti [Architecture](1_ARCHITECTURE.md) dan
[Agent & Developer Guidelines](4_AGENT_DEV_GUIDELINES.md). Laporan di `docs/reports/` adalah
bukti historis, bukan petunjuk konfigurasi aktif.

## 1. Ringkasan URL

| Environment | Web                           | API base                         | Health check                            | Sumber konfigurasi                      |
| ----------- | ----------------------------- | -------------------------------- | --------------------------------------- | --------------------------------------- |
| Local       | `http://localhost:3000`       | `http://localhost:4000/v1`       | `http://localhost:4000/v1/health`       | root `.env` + `apps/web/.env.local`     |
| Preview     | URL unik dari Vercel          | `/v1` pada origin yang sama      | `<preview-url>/v1/health`               | Vercel Preview Environment Variables    |
| Production  | `https://qlickhub.vercel.app` | `https://qlickhub.vercel.app/v1` | `https://qlickhub.vercel.app/v1/health` | Vercel Production Environment Variables |

Konfigurasi yang direkomendasikan adalah **same-origin**: browser selalu memakai `/v1` di
Preview/Production. `vercel.json` meneruskan rute itu ke Express API sehingga tidak perlu
menanam domain API di kode frontend dan cookie tetap first-party.

## 2. Satu sumber konfigurasi untuk setiap environment

| File/tempat                        | Fungsi                                                             | Boleh berisi secret?         | Masuk Git? |
| ---------------------------------- | ------------------------------------------------------------------ | ---------------------------- | ---------- |
| `.env.example`                     | Template kanonikal backend local                                   | Placeholder saja             | Ya         |
| `.env`                             | Nilai backend local yang benar-benar dipakai API dan Sequelize CLI | Ya                           | Tidak      |
| `apps/web/.env.example`            | Template kanonikal frontend local                                  | Tidak                        | Ya         |
| `apps/web/.env.local`              | Nilai browser local yang dipakai Vite                              | Tidak                        | Tidak      |
| `.env.production.example`          | Referensi nama variabel backend Production                         | Placeholder saja             | Ya         |
| `apps/web/.env.production.example` | Referensi variabel browser Production                              | Tidak                        | Ya         |
| Vercel Preview/Production          | Nilai runtime cloud yang sebenarnya, dipisah per scope             | Backend: ya; `VITE_*`: tidak | Tidak      |

`*.example` tidak pernah menjadi sumber runtime. `.env.development.example` hanya referensi
kompatibilitas; setup local baru harus memakai `.env.example`. API sengaja tidak memuat file
`.env.production` lokal ketika berjalan di Vercel.

## 3. Setup local paling singkat

Prasyarat: Node 24, npm 10+, serta PostgreSQL lokal dengan database development dan test yang
sesuai dengan URL di root `.env`.

```bash
npm ci
npm run env:setup:local
npm run env:check
npm --prefix packages/contracts run build
npm run db:migrate
```

`dev:api` mengimpor `@qlick/contracts` dari `packages/contracts/dist`; tanpa build tersebut API gagal
start dengan `Cannot find package .../dist`. Ulangi build setiap kali `packages/contracts` berubah
(misalnya setelah `git pull`).

`env:setup:local` membuat `.env` dan `apps/web/.env.local` dari template hanya jika target belum
ada. Perintah ini idempotent: file yang sudah ada selalu dipertahankan dan nilainya tidak pernah
dicetak.

Jalankan aplikasi di dua terminal:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Buka `http://localhost:3000`. Frontend local memakai
`VITE_API_URL=http://localhost:4000/v1`; API memakai `LOCAL_DATABASE_URL` bila tersedia, lalu
fallback ke `DATABASE_URL`. `NODE_ENV=test` selalu memakai `TEST_DATABASE_URL` dan database test
harus disposable.

## 4. Batas secret dan variabel Production

Atur nilai Production melalui **Vercel Project Settings → Environment Variables → Production**.
Atur kumpulan terpisah pada scope Preview; jangan memakai database, JWT secret, folder Drive,
atau akun layanan Production untuk Preview.

### Backend-only

- Runtime: `NODE_ENV`, `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_POOL_MAX`, `JWT_ACCESS_SECRET`,
  `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_ACCESS_TTL_MINUTES`, `CORS_ORIGIN`, `APP_URL`,
  `COOKIE_SAME_SITE`.
- Storage/email: `ATTACHMENT_STORAGE_PROVIDER`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`,
  `GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_FROM`.
- Scheduler: `CRON_SECRET` (minimal 32 karakter; lihat bagian Scheduler di bawah).
- Backend notifications: `FIREBASE_PROJECT_ID` dan salah satu credential service-account yang
  didukung.
- Distributed link-preview limit: `LINK_PREVIEW_RATE_LIMIT_STORE=postgres` dan
  `RATE_LIMIT_KEY_SECRET`; provider PostgreSQL memakai `DATABASE_URL` yang sudah ada setelah
  migrasi kanonikal 65 diterapkan. Tidak memerlukan URL/token Redis. Semua variabel backend-only.
  Untuk kompatibilitas, pilihan eksplisit `upstash` masih memerlukan `UPSTASH_REDIS_REST_URL`
  dan `UPSTASH_REDIS_REST_TOKEN` (atau alias Marketplace `KV_REST_API_URL`/`KV_REST_API_TOKEN`).
- MCP OAuth 2.1 (`ADR-051`, `QLICKHUB-PRODUCT-MCP` P1a): `MCP_OAUTH_ENABLED` (default `false`
  sampai migrasi `20261215000108-create-mcp-oauth-store.cjs` diterapkan dan secret terisi),
  `MCP_OAUTH_STORE` (`postgres` wajib di Preview dan Production), `MCP_OAUTH_COOKIE_SECRET` (minimal
  32 karakter, wajib saat store `postgres`), `MCP_OAUTH_SIGNING_JWK` (private EC P-256 JWK JSON,
  wajib saat store `postgres`), serta opsional `MCP_OAUTH_RESOURCE_URL` dan
  `MCP_OAUTH_ISSUER_URL`. Rate limit `/oauth` dan `/mcp` memakai store PostgreSQL terdistribusi
  dengan `RATE_LIMIT_KEY_SECRET`. Semua variabel ini **backend-only** dan tidak boleh memakai
  prefix `VITE_*`.

Untuk Vercel serverless, `DATABASE_URL` harus memakai Supabase Transaction Pooler dan
`DATABASE_POOL_MAX=1`. `DATABASE_SSL=true` wajib di Production. Gunakan origin HTTPS eksplisit
pada `CORS_ORIGIN`; wildcard dilarang.

Region fungsi API dikunci di `vercel.json` (`"regions": ["hnd1"]`, Tokyo) agar sama dengan region
database Supabase Production (`ap-northeast-1`). Tanpa pengaturan ini Vercel memakai default `iad1`
(AS Timur) dan setiap query menyeberangi Pasifik: pada 2026-11-03, dari browser di Jakarta, `/v1`
tanpa database ±290 ms dan `/v1/health` dengan dua query ±590 ms (±150 ms per query). Pengaturan
ini juga berlaku untuk Preview. Bila database Production dipindah ke region lain, ubah `regions`
di rilis yang sama, lalu pastikan header `x-vercel-id` pada `/v1/health` berakhiran region baru.

Preview dan Production wajib memakai database masing-masing dan secret identifier terpisah.
Default Production/Preview adalah PostgreSQL; jangan mengaktifkannya sebelum migrasi 65.
Verifikasi bahwa role koneksi runtime memiliki akses sebagai pemilik tabel/function hasil migrasi.
Role non-owner memerlukan review grants/RLS backend terlebih dahulu; jangan memberikan akses ke
`anon`/`authenticated` atau menonaktifkan RLS untuk membuat smoke test lolos.
Konfigurasi database/secret yang wajib harus tersedia; bila memilih Upstash secara eksplisit,
resource Redis juga harus terpisah per environment. Jangan memakai memory sebagai provider utama
Production. Gangguan provider mempertahankan fallback lokal yang disetujui, dengan warning
tersanitasi; konsistensi global tidak diklaim selama degradasi.

PostgreSQL memakai transaksi per identifier dan waktu database untuk rolling window eksak, bukan
weighted two-bucket. Cleanup menghapus paling banyak 100 bucket kedaluwarsa per request;
bucket idle dapat tertinggal sampai traffic berikutnya. Pool aplikasi tetap max 1 di Vercel;
pantau antrean pool, latency dan warning karena counter berbagi sumber daya dengan data aplikasi.
PostgreSQL bukan jaminan bebas biaya: pemakaian tetap mengikuti kapasitas/paket database.
Saat cutover Upstash/PostgreSQL atau rollback provider, pause/drain request link-preview sekurangnya
60 detik dan hindari deployment campuran; counter tidak dibagi antar-provider. Rotasi
`RATE_LIMIT_KEY_SECRET` juga menghasilkan identifier bucket baru dan memakai prosedur pause/drain
yang sama. Lihat
[ADR-006](adr/ADR-006-POSTGRESQL-LINK-PREVIEW-RATE-LIMIT.md).

### Browser-public

- `VITE_API_URL=/v1`
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
  `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`,
  `VITE_FIREBASE_VAPID_KEY`, dan opsional `VITE_FIREBASE_MEASUREMENT_ID`. VAPID key adalah public
  Web Push credential; private key pasangannya dan service-account Firebase tetap backend-only.

Semua `VITE_*` tertanam di JavaScript browser. Jangan pernah memakai prefix itu untuk database
URL, password, private key, JWT secret, atau service-account JSON.

### Scheduler: Supabase Cron (pengingat deadline)

Pekerjaan terjadwal Production dijalankan Supabase Cron di database Production, bukan Vercel Cron
atau browser (`AUTH-012`, [ADR-040](adr/ADR-040-SCHEDULED-JOBS-VIA-SUPABASE-CRON.md)). Satu-satunya
job saat ini memanggil `POST /v1/cron/deadline-reminders` sekali sehari. Setup dilakukan Owner sekali;
bukan migrasi kanonikal karena database lokal/test tidak memiliki `pg_cron`/`pg_net`.

1. Buat secret acak minimal 32 karakter (misalnya `openssl rand -hex 32`). Simpan sebagai
   `CRON_SECRET` di **Vercel → Environment Variables → Production**, lalu redeploy. Tanpa variabel ini
   route menjawab `503` dan tidak menjalankan apa pun. Jangan menyimpan nilainya di Git, chat,
   laporan, atau variabel `VITE_*`.
2. Di Supabase Production: aktifkan extension `pg_cron` dan `pg_net` (Integrations → Cron, atau
   Database → Extensions).
3. Di SQL Editor Supabase Production, simpan URL dan secret di Vault (sekali):

   ```sql
   select vault.create_secret('https://qlickhub.vercel.app/v1/cron/deadline-reminders', 'qlickhub_deadline_reminders_url');
   select vault.create_secret('<nilai CRON_SECRET yang sama dengan Vercel>', 'qlickhub_cron_secret');
   ```

4. Jadwalkan job harian 08:05 WIB (`5 1 * * *` UTC):

   ```sql
   select cron.schedule(
     'qlickhub-deadline-reminders',
     '5 1 * * *',
     $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'qlickhub_deadline_reminders_url'),
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'qlickhub_cron_secret')
       ),
       body := '{}'::jsonb,
       timeout_milliseconds := 30000
     );
     $$
   );
   ```

5. Verifikasi sekali tanpa menunggu jadwal: jalankan isi `$$ … $$` di atas secara manual, lalu
   periksa hasilnya. `status_code` harus `200`; `401` berarti secret Vault berbeda dengan Vercel,
   `503` berarti `CRON_SECRET` belum ter-deploy.

   ```sql
   select status_code, timed_out, error_msg, created
   from net._http_response order by created desc limit 5;
   select status, return_message, start_time
   from cron.job_run_details order by start_time desc limit 5;
   ```

Catatan operasional: `pg_net` tidak mengulang request gagal dan menyimpan respons sekitar 6 jam;
job idempoten, sehingga run berikutnya menyusul. Log API mencatat event `cron.deadline_reminders`
dengan jumlah task dan pengingat. `cron.job_run_details` tidak dibersihkan otomatis; hapus baris lama
secara berkala. Untuk rotasi secret, perbarui Vercel dan Vault bersamaan (`vault.update_secret`).
Untuk menonaktifkan: `select cron.unschedule('qlickhub-deadline-reminders');`.

**Job kedua — akses berbatas waktu (MEMBER-ACCESS-HUB P5).** `POST /v1/cron/membership-expiry`
hanya mencatat activity `membership_expired` untuk keanggotaan yang `expires_at`-nya sudah lewat;
akses sudah ditolak tanpa job ini. Memakai secret yang sama. Setelah job pengingat di atas terpasang:

```sql
select vault.create_secret('https://qlickhub.vercel.app/v1/cron/membership-expiry', 'qlickhub_membership_expiry_url');
select cron.schedule(
  'qlickhub-membership-expiry',
  '17 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'qlickhub_membership_expiry_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'qlickhub_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
```

Log API mencatat event `cron.membership_expiry` dengan `recordedCount`. Nonaktifkan dengan
`select cron.unschedule('qlickhub-membership-expiry');`.

### Release-only dan test-only

- `MIGRATION_DATABASE_URL` adalah koneksi Session Pooler/direct yang lebih berhak. Inject hanya
  ke runner rilis saat audit atau migrasi; jangan simpan di Vercel runtime.
- `TEST_DATABASE_URL` hanya untuk database PostgreSQL disposable di local/CI; jangan set pada
  Vercel Production.
- Alias `PRODUCTION_DATABASE_URL` tetap didukung untuk kompatibilitas lama, tetapi release baru
  harus memilih nama kanonikal `MIGRATION_DATABASE_URL`.

## 5. Alur Preview

1. Konfigurasikan seluruh variabel dengan scope **Preview** dan resource Preview tersendiri.
2. Jalankan `npm run validate`, `npm run env:check`, dan `npm run build` secara lokal.
3. Push branch/PR bila Git integration aktif, atau jalankan `vercel` untuk deploy manual.
4. Buka URL yang diberikan Vercel, lalu periksa root/login dan `/v1/health`.
5. Verifikasi request tanpa sesi ke endpoint terlindungi ditolak, lalu lakukan perjalanan peran
   terotentikasi pada Workspace validasi Preview.
6. Verifikasi link preview ke-31 untuk satu pengguna menerima `429 RATE_LIMITED`, pengguna lain
   memiliki bucket terpisah, dan header rate-limit tersedia. Pastikan counter benar-benar tersimpan
   di provider terpilih dan tidak ada warning fallback; respons 429 saja belum membuktikan enforcement
   lintas-instance. Jangan mencatat connection string, secret identifier, atau URL/token Redis.

Vercel menyediakan `VERCEL_URL`; middleware API memasukkan deployment origin tersebut ke
allowlist. `CORS_ORIGIN` tetap harus berisi origin stabil yang memang diizinkan.

## 6. Alur rilis Production

Production bukan sekadar menjalankan perintah deploy. Gunakan urutan berikut agar aplikasi dan
schema tidak drift:

1. Pastikan perubahan sudah memiliki persetujuan rilis dan laporan verifikasi yang berlaku.
2. Jalankan `npm ci`, `npm run validate`, `npm run env:check`, dan `npm run build`.
3. Audit target database dan status seluruh canonical migration secara read-only.
4. Siapkan backup/restorable recovery plan sebelum migrasi yang mengubah schema.
5. Dengan persetujuan eksplisit untuk target Production, inject `MIGRATION_DATABASE_URL` ke
   runner rilis dan jalankan `npm run db:migrate:prod`. Jangan menjalankan `db:migrate:undo`
   secara otomatis pada data Production.
6. Deploy ke Production melalui Git integration yang telah disetujui atau `vercel --prod`.
7. Verifikasi root/login, `/v1`, `/v1/health`, koneksi database, CORS dari origin Production,
   penolakan endpoint terlindungi tanpa sesi, lalu smoke test terotentikasi per peran.
8. Catat deployment ID, URL, command, hasil, warnings, migration status, dan rollback target di
   `docs/reports/` tanpa menyalin nilai env.

Migrasi tidak dijalankan otomatis dari `vercel.json`; ini disengaja agar build web/API tidak
diam-diam mengubah schema. Utamakan migrasi additive/backward-compatible sebelum deploy kode.

**Gate migrasi ([ADR-039](adr/ADR-039-PRODUCTION-MIGRATION-GATE.md)).** `/v1/health` melaporkan
`database.migrations.latest` (nama migrasi terakhir di `SequelizeMeta`) dan `applied`. Langkah
terakhir CI `verify` pada PR ke `main` menjalankan `npm run migrations:prod:check`, yang gagal bila
tree PR memuat migrasi yang lebih baru dari Production. Jalankan migrasi tersebut di Production
(langkah 3–5), lalu jalankan ulang CI sebelum merge. Bila health Production tidak terbaca, CI hanya
memberi peringatan. Cek lokal: `PRODUCTION_HEALTH_URL=<url health> npm run migrations:prod:check`.

## 7. URL Production dan custom domain

URL Production kanonikal saat ini adalah `https://qlickhub.vercel.app`. Jika custom domain
ditambahkan, kode frontend tidak perlu diubah selama web dan API tetap same-origin:

1. Tambahkan dan verifikasi domain di Vercel.
2. Ubah `APP_URL` dan `CORS_ORIGIN` ke domain HTTPS baru.
3. Pertahankan `VITE_API_URL=/v1`.
4. Tambahkan domain ke authorized domains Firebase bila Firebase Authentication digunakan.
5. Redeploy lalu ulangi smoke check CORS, cookie/session, reset-password link, dan health.

Hindari memisahkan web dan API ke dua domain kecuali benar-benar diperlukan; pemisahan itu
menambah konfigurasi CORS, cookie lintas situs, dan risiko salah scope.

## 8. Rollback dan pemeriksaan cepat

- **Aplikasi:** alihkan alias Production ke deployment Vercel terakhir yang terbukti sehat.
- **Database:** jangan menghapus tabel/kolom sebagai rollback spontan. Gunakan recovery plan
  migrasi yang disetujui; deployment lama harus tetap kompatibel dengan migrasi additive.
- **Secret bermasalah:** rotasi di provider/Vercel, redeploy, lalu cabut nilai lama. Jangan
  menyalin secret ke commit, chat, TODO, atau laporan.
- **Error 5xx:** setiap respons 5xx menulis satu baris JSON `event: "api.error"` ke Vercel Logs
  (request id, route, status, kode, pesan yang sudah disamarkan; tanpa body, query, header, atau
  cookie). Minta pengguna mengirim header `x-request-id` dari respons yang gagal, lalu cari nilai itu
  di Vercel → Logs. Di Production, `detail` respons 5xx selalu `Internal server error`.
- **Notifikasi tertunda:** Production tidak punya scheduler. Baris outbox yang jatuh tempo atau gagal
  dicoba ulang saat user membuka daftar notifikasi (maks. 1 batch 50 baris per menit per instance).
  Untuk menguras antrean manual, jalankan `node apps/api/dist/jobs/notificationOutboxWorker.js` dengan
  `DATABASE_URL` target; dead letter dikelola lewat `notificationOutboxAdmin.js`.
- **Health `503`:** periksa koneksi/pool database dan migration status sebelum menyimpulkan login
  atau frontend rusak.

Checklist minimum setelah setiap deploy:

- `/` membuka/redirect ke login tanpa halaman 404.
- `/v1` dan `/v1/health` merespons; health melaporkan database connected.
- Origin yang tidak diizinkan gagal; origin deployment yang benar lolos.
- Endpoint terlindungi menolak request tanpa sesi.
- Login dan satu journey role-aware memakai record persisten dari backend.
- Upload/read evidence memakai storage environment yang benar, bukan fallback local.

## 9. Bukti konfigurasi terdahulu

- [Production release](reports/PRODUCTION_RELEASE_2026-08-28.md)
- [Production database pool repair](reports/PRODUCTION_DB_CONNECTION_POOL_2026-08-29.md)
- [Local performance and security hardening](reports/LOCAL_PERFORMANCE_AND_SECURITY_HARDENING_2026-09-01.md)

Gunakan tautan tersebut untuk histori keputusan/hasil saat itu; gunakan dokumen ini untuk langkah
operasional yang aktif.
