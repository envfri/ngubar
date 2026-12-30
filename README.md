# NGUBAR

Ngumpul bareng, mulai dari secangkir kopi. Web dan PWA: host membuat ajakan di sebuah kafe, orang lain melihatnya di peta, bergabung, lalu berkabar lewat chat.

SvelteKit 3 + TypeScript, PostgreSQL 16 + PostGIS, dan WebSocket, dalam satu proses Node di belakang Caddy.

## Pasang di Ubuntu 24.04

```bash
sudo bash deploy/pasang.sh ngubar.id email-pemilik@contoh.id
```

Skrip ini memasang Node 22, PostgreSQL, PostGIS, dan Caddy, membuat database dan rahasia, mengimpor 5.666 kafe Jakarta, lalu menyalakan layanan, cadangan harian, dan firewall. Aman dijalankan ulang.

Setelah itu:

1. Arahkan DNS domain dan `www` ke server.
2. Isi kredensial login di `/etc/ngubar/env`, lalu `sudo systemctl restart ngubar`.
3. Masuk dengan email pemilik, buka `/admin`, dan pindai kode dua langkah.
4. Di **Admin > Konfigurasi**, isi nama pengendali data dan email kontak. Keduanya tampil di Kebijakan Privasi.
5. Di **Admin > Integrasi**, isi Mailketing, Turnstile, dan (opsional) R2, lalu tekan tombol ujinya.
6. Simpan salinan `APP_KEY` di luar server. Tanpa kunci ini, rahasia tersimpan dan cadangan tidak bisa dibuka.

Versi baru: `sudo bash deploy/perbarui.sh`. Versi lama tetap jalan bila build gagal.

### Kredensial

| Layanan | Tempat | Yang didaftarkan |
| --- | --- | --- |
| Google | Google Cloud Console, OAuth client jenis Web | `https://DOMAIN/auth/google/callback` |
| LinkedIn | LinkedIn Developers, produk *Sign In with LinkedIn using OpenID Connect* | `https://DOMAIN/auth/linkedin/callback` |
| Mailketing | Token API v2, dan verifikasi domain pengirim | |
| Foto Google Maps (opsional) | API key di Google Cloud dengan Maps JavaScript API, Places UI Kit, dan Places API (New) aktif. Butuh akun penagihan | Batasi kunci ke `https://DOMAIN/*` |
| Turnstile | Dasbor Cloudflare | Domain situs |
| R2 | Token *Object Read & Write* untuk satu bucket | |

## Pengembangan

Butuh Node 22.18+, PostgreSQL 16, dan PostGIS.

```bash
cp .env.example .env    # isi APP_KEY dan OWNER_EMAIL, nyalakan OIDC_MOCK_BASE
npm ci
npm run db:migrate && npm run db:kafe
npm run dev:oidc        # login tiruan, di terminal terpisah
npm run dev
```

Login tiruan hanya berlaku bila `ORIGIN` adalah localhost.

```bash
npm run check                    # tipe
npm test                         # aturan inti
npm run build && npm run e2e     # alur lengkap di browser, database ngubar_test dan ngubar_test2 dikosongkan
```

`npm run e2e` butuh database `ngubar_test` dan `ngubar_test2` (masing-masing dengan ekstensi `postgis` dan `pg_trgm`) dan Chromium dari `npx playwright install chromium`.

## Susunan

| Folder | Isi |
| --- | --- |
| `src/lib/shared` | Aturan tanpa server: ajakan, pencocokan nama, filter pesan, waktu WIB, skema konfigurasi |
| `src/lib/server` | Database, login, ajakan, chat, moderasi, notifikasi, penyimpanan, tugas terjadwal |
| `src/routes/(app)` | Halaman pengguna |
| `src/routes/admin` | Panel admin |
| `drizzle` | Migrasi database. Ubah `schema.ts`, lalu `npm run db:generate` |
| `deploy`, `scripts` | Pemasangan, cadangan, impor kafe |

Hak akses diperiksa terpusat di `src/hooks.server.ts`: halaman baru otomatis tertutup sampai didaftarkan sebagai publik, dan halaman admin baru otomatis 404 sampai diberi peran.

## Perawatan

- **Log:** `journalctl -u ngubar -f`
- **Cadangan:** tiap hari pukul 02.00 WIB ke `/var/lib/ngubar/cadangan`, terenkripsi, 14 berkas bergilir, disalin ke R2 bila terhubung. Tanpa R2, salin sendiri ke luar server.
- **Memulihkan:** `node scripts/pulihkan.mjs <cadangan.enc> /tmp/ngubar.dump`, lalu ikuti perintah `pg_restore` yang ditampilkan.
- **Ponsel autentikator hilang:** `node scripts/reset-2fa.mjs email@contoh.id`
- **Kesehatan:** `GET /sehat` menjawab `ok`. Pasang pemantau dari luar.

Dua perintah `node scripts/...` di server dijalankan sebagai pengguna `ngubar` dengan lingkungannya:

```bash
sudo -u ngubar bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && node scripts/reset-2fa.mjs email@contoh.id'
```

## Lisensi pihak ketiga

Peta: OpenFreeMap dan OpenStreetMap. Data kafe: lihat `data-awal/SUMBER.md`. Huruf: Plus Jakarta Sans, SIL OFL 1.1 (`assets/fonts/OFL.txt`).
