# NGUBAR

Ngumpul bareng, mulai dari secangkir kopi. Web dan PWA: host membuat ajakan di sebuah kafe, orang lain melihatnya di peta, bergabung, lalu berkabar lewat chat.

SvelteKit 3 + TypeScript, PostgreSQL 16 + PostGIS, dan WebSocket, dalam satu proses Node di belakang Caddy.

## Pasang di Ubuntu 24.04

Belum punya domain, cukup pakai IP server:

```bash
sudo bash deploy/pasang.sh 203.0.113.5 email-pemilik@contoh.id
```

Sudah punya domain yang mengarah ke server: ganti IP itu dengan domainnya.

Skrip ini memasang Node 22, PostgreSQL, PostGIS, dan Caddy, membuat database dan rahasia, mengimpor 47.462 kafe se-Indonesia, lalu menyalakan layanan, HTTPS, cadangan harian, dan firewall. Di akhir tampil alamat situs serta kata sandi sementara pemilik. Aman dijalankan ulang.

Setelah itu:

1. Masuk dengan email dan kata sandi tersebut, ganti kata sandinya, lalu lengkapi data diri.
2. Buka `/admin` dan pindai kode dua langkah.
3. Di **Admin > Konfigurasi**, isi nama pengendali data dan email kontak. Keduanya tampil di Kebijakan Privasi.
4. Di **Admin > Integrasi**, isi Google, Mailketing, Turnstile, dan (opsional) R2, lalu tekan tombol ujinya.
5. Simpan salinan `APP_KEY` dari `/etc/ngubar/env` di luar server. Tanpa kunci ini, rahasia tersimpan dan cadangan tidak bisa dibuka.

Versi baru: `sudo bash deploy/perbarui.sh`. Versi lama tetap jalan bila build gagal.

### Email

Mailketing API v2. Verifikasi domain pengirim di Mailketing (menu Add Domain), isi alamat pengirim di **Admin > Konfigurasi**, lalu token di **Admin > Integrasi**. Kartu *Kesehatan email* di halaman itu menampilkan kredit, status domain, kegagalan terakhir, dan alamat webhook yang perlu ditempel di Mailketing untuk *Bounce* dan *Unsubscribe*. Alamat yang mental permanen, atau tiga kali dalam 30 hari, tidak dikirimi lagi. Bila token, kredit, atau domainnya bermasalah, email ditahan dan dicoba lagi tiap 15 menit selama 3 jam.

### Alamat IP dan domain

```bash
sudo bash deploy/alamat.sh ngubar.id
```

Mengganti alamat kapan saja tanpa mengubah data. Dengan IP publik, situs dibuka lewat `https://203-0-113-5.sslip.io`, nama gratis yang menunjuk ke IP itu, supaya bisa memakai sertifikat HTTPS resmi. Bila gagal, atau IP-nya jaringan lokal, dipakai sertifikat buatan sendiri dan browser memberi peringatan. Setelah ganti alamat, pengguna masuk lagi dan alamat balik Google didaftarkan ulang.

### Login lokal

Email dan kata sandi hanya untuk akun yang dibuatkan: pemilik dari server, penguji dari **Admin > Pengguna**. Tidak ada pendaftaran umum dengan kata sandi.

- **Lupa kata sandi pemilik:** `sudo bash deploy/sandi.sh email@contoh.id`
- Setelah akun pemilik terhubung ke Google, login lokal bisa dimatikan di **Admin > Konfigurasi**.

### LinkedIn

Pengguna mengisi username LinkedIn saat daftar dan langsung aktif. Admin mengeceknya di **Admin > Cek LinkedIn**: samakan nama dan foto, lalu setujui atau tolak. Yang ditolak tidak bisa membuat atau ikut ajakan sampai mengirim data yang diperbaiki. Setelah disetujui, nama dan username terkunci; untuk membukanya, tolak lagi dari tab Disetujui atau ubah namanya di halaman pengguna. Setelah dua kali ditolak, kiriman berikutnya harus disetujui dulu. Kewajiban dan batasnya diatur di **Admin > Konfigurasi**.

### Mesin pencari

Yang bisa muncul di Google hanya halaman masuk, Tentang, dokumen, dan donasi. Ajakan dan profil orang selalu bertanda `noindex`, tetapi kartu pratinjaunya tetap tampil saat dibagikan. Judul, uraian, kode Google Search Console, dan nyala/matinya diatur di **Admin > Konfigurasi > Mesin pencari**. Peta situs: `/sitemap.xml`.

### Kredensial

| Layanan | Tempat | Yang didaftarkan |
| --- | --- | --- |
| Google | Google Cloud Console, OAuth client jenis Web | `https://DOMAIN/auth/google/callback` |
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
npm run build && npm run e2e     # alur lengkap di browser, database ngubar_test sampai ngubar_test4 dikosongkan
```

`npm run e2e` butuh database `ngubar_test`, `ngubar_test2`, `ngubar_test3`, dan `ngubar_test4` (masing-masing dengan ekstensi `postgis` dan `pg_trgm`) dan Chromium dari `npx playwright install chromium`.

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
