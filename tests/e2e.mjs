// Uji ujung ke ujung pada hasil build: npm run build && npm run e2e
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import sharp from 'sharp';
import { aksi, akun, api, besok, buat, daftar, detik, ember, foto, id, lapor, lewat, log, mailketing, masuk, mulai, orang, ORIGIN, pesan, skor, sql, surat, totp, tunggu, tutup, uji } from './bantu.mjs';

try {
	await mulai();
	console.log('Pendaftaran');
	const tamu = await orang();
	await uji('halaman pribadi mengarah ke masuk, tujuan luar ditolak', async () => {
		await tamu.goto(ORIGIN + '/buat'); assert.equal(new URL(tamu.url()).pathname + new URL(tamu.url()).search, '/masuk?next=%2Fbuat');
		assert.equal((await api(tamu, '/api/kafe?q=a')).status(), 401);
		await masuk(tamu, 'google', 'Uji Next', 'next@contoh.test', '//jahat.example/x'); assert.equal(new URL(tamu.url()).origin, ORIGIN);
	});
	await uji('di bawah 18 ditolak, datanya dihapus, dan tidak bisa mencoba lagi', async () => {
		const p = await orang(); await masuk(p, 'google', 'Anak Muda', 'muda@contoh.test');
		await daftar(p, { nomor: '081211112222', lahir: `${new Date().getFullYear() - 16}-01-01` });
		assert.match(p.url(), /galat=usia/); assert.equal(await id('muda@contoh.test'), undefined);
		await masuk(p, 'google', 'Anak Muda', 'muda@contoh.test'); assert.match(p.url(), /galat=ditolak/);
	});
	await uji('state login palsu ditolak', async () => { const p = await orang(); await p.goto(ORIGIN + '/auth/google/callback?code=x&state=y'); assert.match(p.url(), /galat=gagal/); });
	const raka = await akun('Raka Surya Pratama', 'raka@contoh.test');
	const sari = await akun('Sari Anindya', 'sari@contoh.test', { gender: 'cewek' });
	const bima = await akun('Bima Aditya', 'bima@contoh.test');
	const dewi = await akun('Dewi Lestari', 'dewi@contoh.test', { gender: 'cewek' });

	console.log('Ajakan');
	await uji('tanpa LinkedIn tidak bisa host', async () => { await sql`update users set linkedin = null, linkedin_cek = null where email = 'bima@contoh.test'`; assert.match(JSON.stringify(await buat(bima)), /LinkedIn/); });
	await uji('aturan jam, isi, dan jumlah diperiksa di server', async () => {
		for (const [o, re] of [[{ selesai: '18:00' }, /paling lama 3 jam/], [{ mulai: '20:30', selesai: '21:30' }, /antara 07.00 dan 21.00/], [{ guests: 9 }, /1 sampai 5/], [{ description: 'WA 081234567890' }, /Jangan tulis/], [{ tanggal: '2020-01-01' }, /sudah lewat/]]) assert.match(JSON.stringify(await buat(raka, o)), re);
	});
	const duo = await buat(raka);
	await uji('ajakan berdua terbit dan tampil di peta', async () => { assert.match(duo, /^[a-z0-9]{8}$/); await sari.goto(ORIGIN); await sari.waitForSelector('.pin-peta', { timeout: 8000 }); await sari.waitForSelector('text=Lihat & gabung'); await foto(sari, 'peta'); });
	await uji('gender host terlihat oleh calon peserta, gender orang lain tidak bocor', async () => {
		await sari.locator('.lembar').getByRole('img', { name: 'Cowok' }).waitFor(); await sari.goto(`${ORIGIN}/a/${duo}`); await sari.locator('main').getByRole('img', { name: 'Cowok' }).first().waitFor(); await foto(sari, 'detail');
		const t = await orang(); await t.goto(`${ORIGIN}/a/${duo}`); assert.equal(await t.locator('main').getByRole('img', { name: /cowok|gender/i }).count(), 0); assert.ok(!(await t.content()).includes('hostGender:"cowok"'));
		assert.ok(!JSON.stringify(await (await api(raka, `/u/${await id('sari@contoh.test')}/__data.json`)).json()).includes('"cewek"'));
	});
	await uji('maksimal 2 ajakan aktif dan tidak boleh bentrok', async () => { assert.match(JSON.stringify(await buat(raka, { mulai: '14:30', selesai: '15:30' })), /jam itu/); await buat(raka, { mulai: '17:00', selesai: '18:00', guests: 3, audience: 'cewek' }); assert.match(JSON.stringify(await buat(raka, { mulai: '10:00', selesai: '11:00' })), /2 ajakan aktif/); });
	await uji('tamu tautan melihat seperlunya, tanpa id atau bio host', async () => {
		const p = await orang(); await p.goto(`${ORIGIN}/a/${duo}`); const html = await p.content();
		assert.ok(!html.includes(await id('raka@contoh.test')) && !html.includes('raka@contoh.test') && !html.includes('Surya')); assert.match(html, /kartu\?jenis=og/);
		const k = await p.request.get(`${ORIGIN}/a/${duo}/kartu`); assert.equal(k.headers()['content-type'], 'image/png'); assert.equal((await sharp(await k.body()).metadata()).height, 1350);
	});
	await uji('gabung butuh LinkedIn, dan bisa langsung diisi di halaman ajakan', async () => { assert.match(await pesan(await aksi(bima, `/a/${duo}?/gabung`, {})), /LinkedIn/); await bima.goto(`${ORIGIN}/a/${duo}`); await bima.fill('[placeholder^="Cek username"]', 'https://www.linkedin.com/in/Bima-Aditya/?x=1'); await bima.click('aside button:text-is("Simpan")'); await bima.waitForSelector('text=Gabung ajakan ini'); assert.equal((await sql`select linkedin from users where email = 'bima@contoh.test'`)[0].linkedin, 'bima-aditya'); });
	const grup = (await sql`select code from invitations where guests = 3`)[0].code;
	await uji('khusus cewek menolak cowok', async () => assert.match(await pesan(await aksi(bima, `/a/${grup}?/gabung`, {})), /khusus cewek/));
	const tono = await akun('Tono Wijaya', 'tono@contoh.test');
	await uji('tempat terakhir direbut bersamaan: hanya satu yang dapat', async () => {
		const r = await Promise.all([aksi(sari, `/a/${duo}?/gabung`, {}), aksi(tono, `/a/${duo}?/gabung`, {})]);
		assert.equal(r.map((x) => x.status()).filter((s) => s === 200).length, 1);
		assert.equal((await sql`select count(*)::int n from participants p join invitations i on i.id = p.invitation_id where i.code = ${duo} and p.status = 'joined' and not p.is_host`)[0].n, 1);
		// Pastikan Sari yang di dalam untuk uji berikutnya.
		await aksi(tono, `/a/${duo}?/keluar`, {}); await aksi(sari, `/a/${duo}?/gabung`, {});
	});
	await uji('persetujuan host', async () => {
		const c = await buat(tono, { mulai: '09:00', selesai: '10:00', guests: 2, setujui: true }); await aksi(bima, `/a/${c}?/gabung`, {});
		assert.equal((await api(bima, `/api/ajakan/${c}/pesan`)).status(), 404);
		await aksi(sari, `/a/${c}?/putuskan`, { id: await id('bima@contoh.test'), terima: '1' }); assert.equal((await api(bima, `/api/ajakan/${c}/pesan`)).status(), 404);
		await tono.goto(`${ORIGIN}/a/${c}`); await tono.click('text=Terima'); await tunggu(async () => (await api(bima, `/api/ajakan/${c}/pesan`)).status() === 200);
	});

	console.log('Chat');
	await raka.goto(`${ORIGIN}/a/${duo}/chat`); await sari.goto(`${ORIGIN}/a/${duo}/chat`); await sari.waitForTimeout(500);
	await uji('pesan sampai langsung lewat WebSocket', async () => { await raka.fill('[aria-label="Tulis pesan"]', 'Halo Sari, sampai ketemu besok!'); await raka.keyboard.press('Enter'); await sari.waitForSelector('text=sampai ketemu besok', { timeout: 3000 }); });
	await uji('nomor HP ditahan, tercatat tersamar, dan bisa dipaksa', async () => {
		await raka.fill('[aria-label="Tulis pesan"]', 'WA ku 0812-3456-7890'); await raka.keyboard.press('Enter'); await raka.waitForSelector('text=Yakin kirim ini?'); await foto(raka, 'tahan'); await raka.click('text=Ubah pesan');
		const [h] = await sql`select * from held_messages`; assert.ok(!h.excerpt.includes('3456')); assert.equal(h.sent_anyway, false);
	});
	let kunci;
	await uji('foto dirapikan, lokasi GPS dibuang, dan hanya peserta yang bisa membuka', async () => {
		const jpg = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#c96' } }).withExif({ IFD0: { Make: 'RAHASIA' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '6/1 13/1 0/1' } }).jpeg().toBuffer();
		const r = await (await api(raka, `/api/ajakan/${duo}/foto`, { method: 'POST', multipart: { foto: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpg } } })).json(); assert.ok(r.ok, JSON.stringify(r)); kunci = r.pesan.photo;
		const b = await (await api(sari, kunci)).body(), m = await sharp(b).metadata(); assert.deepEqual([m.width, m.height, m.exif], [1280, 640, undefined]);
		assert.equal((await api(tono, kunci)).status(), 404); assert.equal((await api(await orang(), kunci)).status(), 401);
		const x = await (await api(raka, `/api/ajakan/${duo}/foto`, { method: 'POST', multipart: { foto: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<svg onload=alert(1)>') } } })).json(); assert.equal(x.ok, false);
	});
	await foto(sari, 'chat');
	await uji('orang luar tidak bisa membaca, menulis, atau membuka WebSocket', async () => {
		assert.equal((await api(tono, `/api/ajakan/${duo}/pesan`)).status(), 404); assert.equal((await api(tono, `/api/ajakan/${duo}/pesan`, { method: 'POST', data: { body: 'x' } })).status(), 404);
		const ws = (h) => new Promise((ok) => { const w = new WebSocket(ORIGIN.replace('http', 'ws') + '/ws', { headers: h }); w.on('open', () => { w.close(); ok('buka'); }); w.on('error', (e) => ok(e.message)); });
		const ck = (await sari.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
		assert.match(await ws({ origin: ORIGIN }), /401/); assert.match(await ws({ origin: 'https://jahat.example', cookie: ck }), /403/); assert.equal(await ws({ origin: ORIGIN, cookie: ck }), 'buka');
	});
	await uji('formulir dari situs lain ditolak (CSRF)', async () => { const r = await sari.request.fetch(`${ORIGIN}/a/${duo}?/keluar`, { method: 'POST', headers: { origin: 'https://jahat.example', 'content-type': 'application/x-www-form-urlencoded' }, data: 'a=1' }); assert.equal(r.status(), 403); });

	console.log('Setelah selesai');
	await uji('sudah sampai, selesai otomatis, kehadiran, dan riwayat', async () => {
		await sari.click('text=Sudah sampai'); await sari.waitForSelector('text=Kamu sudah sampai');
		assert.equal(JSON.stringify(await (await api(tono, `/u/${await id('sari@contoh.test')}/__data.json`)).json()).includes('Kopi Kenangan'), false);
		await lewat(duo); await detik(); await tunggu(async () => (await sql`select status from invitations where code = ${duo}`)[0].status === 'completed', 75000);
		await aksi(sari, `/a/${duo}?/hadir`, { id: await id('raka@contoh.test'), datang: '1' });
		await tono.goto(`${ORIGIN}/u/${await id('sari@contoh.test')}`); await tono.click('text=Ngopi bareng'); await tono.waitForSelector('text=Raka P.'); assert.match(await tono.innerText('.angka'), /1\/1/); await foto(tono, 'profil');
	});
	await uji('dua kali tidak datang membatasi akun', async () => {
		for (let i = 0; i < 2; i++) { const c = await buat(tono, { mulai: `1${1 + i * 2}:00`, selesai: `1${2 + i * 2}:00`, guests: 2 }); assert.equal(typeof c, 'string', JSON.stringify(c)); const g = await aksi(bima, `/a/${c}?/gabung`, {}); assert.equal(g.status(), 200, await g.text()); await lewat(c); await sql`update invitations set status = 'completed' where code = ${c}`; const v = await aksi(tono, `/a/${c}?/hadir`, { id: await id('bima@contoh.test'), datang: '0' }); assert.equal(v.status(), 200, await v.text()); }
		assert.equal((await sql`select status from users where email = 'bima@contoh.test'`)[0].status, 'restricted'); assert.match(await pesan(await aksi(bima, `/a/${grup}?/gabung`, {})), /dibatasi/);
	});

	console.log('Laporan dan admin');
	await uji('laporan berat dari orang asing tidak menjatuhkan akun', async () => { await lapor(dewi, await id('raka@contoh.test'), 'pelecehan'); assert.equal((await sql`select status from users where email = 'raka@contoh.test'`)[0].status, 'active'); });
	await uji('laporan berat dari teman seajakan menangguhkan dan membatalkan ajakannya', async () => { await lapor(sari, await id('raka@contoh.test'), 'uang', duo); assert.equal((await sql`select status from users where email = 'raka@contoh.test'`)[0].status, 'suspended'); assert.equal((await sql`select status from invitations where code = ${grup}`)[0].status, 'cancelled'); });
	await uji('blokir membuat orang tidak terlihat', async () => { await aksi(sari, `/u/${await id('tono@contoh.test')}?/blokir`, {}); assert.equal((await api(tono, `/u/${await id('sari@contoh.test')}`)).status(), 404); });
	await uji('admin tertutup untuk pengguna biasa', async () => { for (const x of ['/admin', '/admin/pengguna', '/admin/integrasi']) assert.equal((await api(tono, x)).status(), 404); });
	const bos = await akun('Pemilik Ngubar', 'pemilik@contoh.test', { ctx: { viewport: { width: 1360, height: 900 } } });
	await uji('admin wajib dua langkah, dan kode tidak bisa dipakai ulang', async () => {
		await bos.goto(ORIGIN + '/admin/pengguna'); assert.match(bos.url(), /2fa/); const s = (await bos.innerText('b[style]')).replace(/\s/g, '');
		await bos.fill('[name=kode]', '000000'); await bos.click('button:has-text("Masuk ke admin")'); await bos.waitForSelector('text=Kode salah'); const k = totp(s); await bos.fill('[name=kode]', k); await bos.click('button:has-text("Masuk ke admin")'); await bos.waitForURL(ORIGIN + '/admin'); await foto(bos, 'a-ringkasan', true);
		const p = await orang(); await masuk(p, 'google', 'Pemilik Ngubar', 'pemilik@contoh.test'); await p.goto(ORIGIN + '/admin/2fa'); await p.fill('[name=kode]', k); await p.click('button:has-text("Masuk ke admin")'); await p.waitForSelector('text=sudah dipakai');
	});
	await uji('tinjau laporan: buka chat tercatat, lalu pulihkan', async () => {
		const r = (await sql`select id from reports where category = 'uang'`)[0].id; await bos.goto(`${ORIGIN}/admin/laporan`); await foto(bos, 'a-laporan', true); await bos.goto(`${ORIGIN}/admin/laporan/${r}`); await bos.click('text=Buka chat'); await bos.waitForSelector('text=sampai ketemu besok'); await foto(bos, 'a-tinjau', true);
		assert.equal((await sql`select count(*)::int n from audit_log where action = 'chat.dibuka'`)[0].n, 1); assert.equal((await api(bos, kunci)).status(), 200);
		await bos.check('input[value=tolak]'); await bos.click('button:text-is("Terapkan")'); await bos.waitForURL('**/admin/laporan'); assert.equal((await sql`select status from users where email = 'raka@contoh.test'`)[0].status, 'active');
	});
	await uji('halaman pengguna di admin terbuka', async () => { await bos.goto(`${ORIGIN}/admin/pengguna`); await bos.click('text=Dewi Lestari'); await bos.waitForSelector('text=Identitas'); await foto(bos, 'a-pengguna', true); assert.equal(typeof (await buat(dewi)), 'string'); });
	await uji('konfigurasi berlaku langsung, berversi, dan bisa dikembalikan', async () => {
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.fill('[name="invite.defaultGuests"]', '3'); await bos.fill('[name="site.controllerName"]', 'Budi Uji'); await foto(bos, 'a-konfigurasi', true); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=Versi 1 berlaku');
		await sari.goto(ORIGIN + '/buat'); assert.equal(await sari.innerText('output'), '3'); const p = await orang(); await p.goto(ORIGIN + '/legal/privasi'); assert.match(await p.innerText('main'), /Budi Uji/);
		await bos.fill('[name="account.minAge"]', '18'); await bos.fill('[name="invite.maxGuests"]', '2'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=Tamu bawaan tidak boleh');
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.fill('[name="invite.maxGuests"]', '4'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=Versi 2 berlaku'); await bos.click('button:text-is("Kembalikan")'); await bos.waitForSelector('text=sebagai versi 3');
	});
	await uji('rahasia terenkripsi dan tidak pernah dikirim balik', async () => { await bos.goto(ORIGIN + '/admin/integrasi'); await bos.fill('[name=MAILKETING_TOKEN]', 'token-rahasia-123'); await bos.click('text=Simpan Mailketing'); await bos.waitForSelector('text=Tersimpan terenkripsi'); await bos.reload(); assert.ok(!(await bos.content()).includes('token-rahasia-123')); assert.ok(!(await sql`select value from secrets where key = 'MAILKETING_TOKEN'`)[0].value.includes('token')); await foto(bos, 'a-integrasi', true); });
	await uji('email lewat Mailketing: isi, pengirim, dan penerima benar', async () => {
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.fill('[name="notify.emailFrom"]', 'halo@ngubar.test'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=berlaku.'); await bos.goto(ORIGIN + '/admin/integrasi'); await bos.waitForSelector('text=1.500'); await bos.click('text=Kirim email uji'); await bos.waitForSelector('text=Email uji dikirim');
		const c = await buat(raka, { mulai: '12:00', selesai: '13:00', guests: 2 }); await aksi(sari, `/a/${c}?/gabung`, {});
		const m = await tunggu(() => surat.find((x) => x.recipient === 'raka@contoh.test' && x.subject.includes('gabung'))); assert.deepEqual([m.from_email, m.from_name, m.subject], ['halo@ngubar.test', 'NGUBAR', 'Sari A. gabung ajakanmu']); assert.match(m.content, new RegExp(`${ORIGIN}/a/${c}`)); assert.ok(!surat.some((x) => /Anindya/.test(x.content)));
	});
	await uji('email: HTML dikenali Mailketing, bisa berhenti tanpa masuk, dan status pengirim terbaca', async () => {
		const m = surat.find((x) => x.recipient === 'raka@contoh.test'); assert.ok(m.content.includes('<html>')); assert.ok(!/undefined|\[object/.test(m.content)); const url = m.content.match(/href="([^"]*\/berhenti\/[^"]*)"/)[1], p = await orang();
		assert.equal((await api(p, url.replace(ORIGIN, '').replace(/.$/, (c) => (c === 'x' ? 'y' : 'x')))).status(), 404); await p.goto(url); assert.equal((await sql`select email_on from users where email = 'raka@contoh.test'`)[0].email_on, true); await foto(p, 'berhenti'); await p.click('text=Ya, berhenti'); await p.waitForSelector('text=Email sudah dimatikan'); assert.equal((await sql`select email_on from users where email = 'raka@contoh.test'`)[0].email_on, false); await p.click('text=Nyalakan lagi'); await p.waitForSelector('text=Berhenti menerima email?');
		await bos.goto(ORIGIN + '/admin/integrasi'); await bos.waitForSelector('text=Kesehatan email'); assert.equal(await bos.locator('text=belum terverifikasi di Mailketing').count(), 0); await foto(bos, 'a-email', true);
	});
	await uji('webhook mental: kunci diperiksa, alamat mati dihentikan, gangguan sementara dihitung', async () => {
		const url = (await bos.inputValue('input[readonly]')).replace(ORIGIN, ''), t = await orang(), kirim = (u, data) => t.request.fetch(ORIGIN + u, { method: 'POST', data }), m = surat.findLast((x) => x.recipient === 'raka@contoh.test'), mental = async (e) => (await sql`select email_mental from users where email = ${e}`)[0].email_mental, b = { type: 'bounce', email: 'Raka@contoh.test', date: '2026-08-18 10:20:00' };
		assert.equal((await kirim(url.replace(/.$/, (c) => (c === 'x' ? 'y' : 'x')), b)).status(), 404); for (let i = 0; i < 3; i++) assert.equal((await kirim(url, { ...b, reason: 'Mailbox full', message_id: m.id })).status(), 200); assert.equal(await mental('raka@contoh.test'), null);
		await kirim(url, { ...b, reason: '550 User Unknown', message_id: 'lain' }); assert.match(await mental('raka@contoh.test'), /User Unknown/); await kirim(url, { type: 'unsubscribe', email: 'dewi@contoh.test' }); assert.equal((await sql`select email_on from users where email = 'dewi@contoh.test'`)[0].email_on, false); assert.equal((await kirim(url, { type: 'bounce', email: 'tidak@ada.test' })).status(), 200);
		await bos.goto(`${ORIGIN}/admin/pengguna/${await id('raka@contoh.test')}`); await bos.click('text=Coba kirim lagi'); await bos.waitForSelector('text=dikirim lagi'); assert.equal(await mental('raka@contoh.test'), null);
	});
	await uji('kredit habis: email ditahan, percobaan berhenti, dan pemilik dikabari sekali', async () => {
		mailketing.status = 402; const awal = mailketing.dicoba, k = await buat(raka, { mulai: '18:00', selesai: '19:00', guests: 2 }); assert.equal(typeof k, 'string', JSON.stringify(k)); await aksi(sari, `/a/${k}?/gabung`, {}); await tunggu(async () => (await sql`select 1 from notifications where type = 'admin-email'`).length === 1); await aksi(sari, `/a/${k}?/keluar`, {});
		await tunggu(async () => (await sql`select count(*)::int n from pgboss.job where name = 'kirim' and state = 'created' and start_after > now() + interval '10 minutes'`)[0].n >= 2); assert.equal(mailketing.dicoba, awal + 1); assert.equal((await sql`select count(*)::int n from notifications where type = 'admin-email'`)[0].n, 1);
		mailketing.status = 200; await bos.goto(ORIGIN + '/admin/integrasi'); await bos.click('text=Kirim email uji'); await bos.waitForSelector('text=Email uji dikirim'); const n = surat.length; await sql`update pgboss.job set start_after = now() where name = 'kirim' and state = 'created'`; await tunggu(() => surat.length >= n + 2); await aksi(raka, `/a/${k}?/batalkan`, { alasan: 'Uji selesai' });
	});
	await uji('R2: diuji dulu, unggahan baru ke R2, berkas lama ikut pindah dan tetap terbuka', async () => {
		await bos.goto(ORIGIN + '/admin/integrasi'); for (const [k, v] of [['R2_ACCOUNT_ID', 'akun'], ['R2_BUCKET', 'ember'], ['R2_ACCESS_KEY_ID', 'kunci'], ['R2_SECRET_ACCESS_KEY', 'rahasia']]) await bos.fill(`[name=${k}]`, v);
		await bos.click('button:has-text("Simpan Cloudflare R2")'); await bos.waitForSelector('text=Tersimpan terenkripsi'); await bos.click('text=Uji R2'); await bos.waitForSelector('text=R2 siap'); assert.equal(ember.size, 0);
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.selectOption('[name="storage.driver"]', 'r2'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=berlaku.');
		await detik(); await tunggu(() => ember.size === 1, 75000); assert.equal((await sql`select driver from files`)[0].driver, 'r2'); assert.equal((await api(sari, kunci)).status(), 200);
	});
	await uji('aturan baru meminta persetujuan ulang', async () => { await bos.goto(ORIGIN + '/admin/konten?dok=aturan-main'); await bos.check('[name=ulang]'); await bos.click('button:has-text("Simpan versi baru")'); await bos.waitForSelector('text=versi 2 berlaku'); await sari.goto(ORIGIN); assert.match(sari.url(), /persetujuan/); await sari.click('text=Aku setuju'); await sari.waitForURL(ORIGIN + '/'); });
	await uji('usulan kafe: ditinjau, disetujui, lalu bisa dicari', async () => {
		const r = await (await api(sari, '/api/kafe', { method: 'POST', data: { name: 'Kopi Uji Coba', address: 'Jl. Uji 1', lat: -6.23, lng: 106.85 } })).json(); assert.ok(r.ok, JSON.stringify(r)); assert.equal((await (await api(sari, '/api/kafe?q=kopi+uji+coba')).json()).kafe.length, 0);
		await bos.goto(ORIGIN + '/admin/tempat'); await foto(bos, 'a-tempat', true); await bos.click('button:has-text("Setujui")'); await bos.waitForSelector('text=Kopi Uji Coba: tersimpan'); assert.equal((await (await api(sari, '/api/kafe?q=kopi+uji+coba')).json()).kafe[0].area, 'Tebet');
	});
	await uji('foto Google: hanya untuk yang masuk, langsung dari Google, dan berhenti di batas bulanan', async () => {
		await aksi(raka, '/persetujuan', {});
		const kode = await buat(raka, { mulai: '10:00', selesai: '11:00', guests: 2 }), kafe = (await sql`select place_id from invitations where code = ${kode}`)[0].place_id;
		await sari.goto(`${ORIGIN}/a/${kode}`); assert.equal(await sari.locator('iframe').count(), 0);
		assert.equal(await sari.getByRole('link', { name: 'Arah Google Maps' }).getAttribute('href'), 'https://www.google.com/maps/dir/?api=1&destination=-6.241575%2C106.847382');
		await bos.goto(ORIGIN + '/admin/integrasi'); await bos.fill('[name=GOOGLE_MAPS_KEY]', 'kunci-peta-uji'); await bos.click('text=Simpan Foto Google Maps'); await bos.waitForSelector('text=Tersimpan terenkripsi');
		// Google tiruan: komponen yang menggambar kotak setinggi 140 piksel.
		const minta = []; await sari.context().route('https://maps.googleapis.com/**', (r) => { minta.push(r.request().url()); r.fulfill({ contentType: 'text/javascript', body: `customElements.define('gmp-place-details-compact', class extends HTMLElement { connectedCallback() { this.style.cssText = 'display:block;height:140px;background:#7ab'; setTimeout(() => this.dispatchEvent(new Event('gmp-load')), 50); } }); window.google = { maps: { importLibrary: async () => ({ Place: { searchByText: async (q) => { window.q = q; return { places: [{ id: 'ChIJuji' }] }; } } }) } }; mulai();` }); });
		await sari.reload(); await sari.waitForSelector('iframe.siap'); assert.equal((await sari.locator('iframe').boundingBox()).height, 140); assert.match(minta[0], /key=kunci-peta-uji/); await foto(sari, 'google');
		const f = sari.frames().find((x) => x.url().includes('/google/')); assert.equal(await f.locator('gmp-place-details-place-request').getAttribute('place'), 'ChIJuji'); assert.equal((await f.evaluate(() => window.q)).textQuery, 'Kopi Kenangan - Ruko Tebet Barat, Tebet');
		assert.equal((await api(await orang(), `/google/${kafe}`)).status(), 303);
		await sql`update counters set n = 9000`; await sari.reload(); assert.equal(await sari.locator('iframe').count(), 0); assert.ok(!(await (await api(sari, `/google/${kafe}`)).text()).includes('kunci-peta-uji'));
	});
	await uji('foto kafe kiriman: ditahan sampai disetujui, lalu terlihat semua orang', async () => {
		const kode = (await sql`select code from invitations i join users u on u.id = i.host_id where u.email = 'raka@contoh.test' and i.status = 'open' limit 1`)[0].code, kafe = (await sql`select place_id from invitations where code = ${kode}`)[0].place_id;
		const jpg = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#8a5a33' } }).jpeg().toBuffer(), kirim = () => api(sari, `/api/kafe/${kafe}/foto`, { method: 'POST', multipart: { foto: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpg } } });
		assert.equal((await kirim()).status(), 403); // bawaan: kiriman pengguna mati
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.check('[name="map.allowPhotos"]'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=berlaku.'); assert.equal((await kirim()).status(), 200);
		const url = '/foto/' + (await sql`select file_key from place_photos`)[0].file_key, tamu = await orang(); assert.equal((await api(tamu, url)).status(), 404); assert.equal((await api(sari, url)).status(), 200);
		await bos.goto(ORIGIN + '/admin/tempat?saring=foto'); await foto(bos, 'a-foto', true); await bos.click('button:has-text("Setujui")'); await bos.waitForSelector('text=Foto disetujui'); assert.equal((await api(tamu, url)).status(), 200);
		await sari.goto(`${ORIGIN}/a/${kode}`); await sari.waitForSelector('.strip img'); await foto(sari, 'foto-sendiri'); await bos.goto(`${ORIGIN}/admin/tempat/${kafe}`); await foto(bos, 'a-tempat-satu', true); await bos.click('button:has-text("Hapus")'); await bos.waitForSelector('text=Foto dihapus'); assert.equal((await api(tamu, url)).status(), 404);
	});

	await uji('semua halaman admin dan pengguna terbuka tanpa galat', async () => {
		for (const x of ['', '/ajakan', '/kategori', '/notifikasi', '/donasi', '/peran', '/log']) { const r = await bos.goto(`${ORIGIN}/admin${x}`); assert.equal(r.status(), 200, x); await foto(bos, 'a' + x.replace('/', '-') + (x ? '' : '-awal'), true); }
		await foto(dewi, 'u-setuju', true); await dewi.goto(ORIGIN); await dewi.click('text=Aku setuju');
		for (const x of ['/', '/ajakanku', '/chat', '/akun', '/notifikasi', '/buat']) { const r = await dewi.goto(ORIGIN + x); assert.equal(r.status(), 200, x); await foto(dewi, 'u' + x.replaceAll('/', '-'), true); }
	});
	await uji('unduh data sendiri tidak memuat rahasia 2 langkah', async () => { const t = await (await api(bos, '/akun/data')).text(); assert.ok(t.includes('pemilik@contoh.test') && !t.includes('totp')); });
	await uji('hapus akun menghapus data dan membatalkan ajakan', async () => { const c = (await sql`select code from invitations i join users u on u.id = i.host_id where u.email = 'dewi@contoh.test'`)[0].code; const r = await (await aksi(dewi, '/akun?/hapus', { yakin: 'hapus' })).json(); assert.equal(r.type, 'redirect'); assert.equal(await id('dewi@contoh.test'), undefined); assert.equal((await sql`select 1 from invitations where code = ${c}`).length, 0); });
	await uji('akun yang ditutup tidak bisa daftar lagi dengan email atau nomor yang sama', async () => { await aksi(bos, `/admin/pengguna/${await id('tono@contoh.test')}?/sanksi`, { jenis: 'close', alasan: 'Uji penutupan akun' }); const p = await orang(); await masuk(p, 'google', 'Tono Wijaya', 'tono@contoh.test'); assert.match(p.url(), /ditolak/); });
	await uji('tidak ada galat JavaScript di browser', async () => assert.deepEqual([raka, sari, bima, dewi, tono, bos].flatMap((p) => p.galat), []));
	await uji('tidak ada galat server', async () => assert.deepEqual(log.split('\n').filter((l) => /error|gagal|Error/i.test(l) && !/Email gagal|Mailketing/.test(l)), []));
} catch (e) { skor.gagal++; console.log('BERHENTI:', e.message, '\n', log.slice(-3000)); }
await tutup();
