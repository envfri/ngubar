// Uji ujung ke ujung: kabari aku, daftar tunggu, sudah pulang aman, dan paspor kafe.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { aksi, akun, api, besok, buat, detik, foto, id, lapor, lewat, log, mulai, orang, ORIGIN, pesan, skor, sql, totp, tunggu, tutup, uji } from './bantu.mjs';

try {
	await mulai();
	console.log('Kabari aku, daftar tunggu, pulang aman, paspor');
	const raka = await akun('Raka Pratama', 'raka@contoh.test'), sari = await akun('Sari Lestari', 'sari@contoh.test', { gender: 'cewek' }), bos = await akun('Pemilik Ngubar', 'pemilik@contoh.test', { ctx: { viewport: { width: 1360, height: 900 } } });
	await bos.goto(ORIGIN + '/admin/pengguna'); await bos.fill('[name=kode]', totp((await bos.innerText('b[style]')).replace(/\s/g, ''))); await bos.click('button:has-text("Masuk ke admin")'); await bos.waitForURL(ORIGIN + '/admin');
	const citra = await akun('Citra Maharani', 'citra@contoh.test', { gender: 'cewek' }), eka = await akun('Eka Putri', 'eka@contoh.test', { gender: 'cewek' }), fajar = await akun('Fajar Nugroho', 'fajar@contoh.test'), gita = await akun('Gita Savitri', 'gita@contoh.test', { gender: 'cewek' });
	const notif = async (email, type) => (await sql`select * from notifications where user_id = ${await id(email)} and type = ${type} order by id`), status = async (kode, email) => (await sql`select p.* from participants p join invitations i on i.id = p.invitation_id where i.code = ${kode} and p.user_id = ${await id(email)}`)[0];
	const area = (p, pilih) => api(p, '/api/area', { method: 'PUT', data: { pilih } }), matang = (kode) => sql`update invitations set created_at = now() - interval '1 minute' where code = ${kode}`;
	let ramai;
	await uji('se-Indonesia: cari di kota lain, jam mengikuti zona kafenya', async () => {
		const p = await akun('Fitri Makassar', 'fitri@contoh.test', { gender: 'cewek' }), cari = async (q) => (await (await api(p, '/api/kafe?' + q)).json()).kafe;
		const kota = await (await api(p, '/api/kota')).json(), mks = kota.find((k) => k.name === 'Makassar'); assert.equal(kota.length, 5); assert.ok(Math.abs(mks.lat + 5.15) < 0.1 && mks.n > 900);
		const [k] = await cari(`lat=${mks.lat}&lng=${mks.lng}`); assert.deepEqual([k.city, k.tz, 'm' in k], ['Makassar', 'WITA', false]); assert.equal((await cari('q=kopi+denpasar'))[0].tz, 'WITA'); assert.equal((await cari('q=kopi+bandung'))[0].city, 'Kota Bandung'); assert.equal((await cari('q=kenangan+kebayoran+baru'))[0].area, 'Kebayoran Baru');
		const kirim = (jam) => aksi(p, '/buat', { kafe: k.id, kategori: 'ngopi', tanggal: besok(), mulai: jam[0], selesai: jam[1], audience: 'bebas', guests: '2', tag: 'santai', description: 'Ngopi sore di Makassar.' });
		assert.ok((await cari('q=sallo+coffee')).some((x) => x.name === 'Sallo Coffee' && x.area === 'Tebet')); assert.equal((await cari('q=tebet')).length, 60); assert.match(await (await kirim(['20:30', '22:30'])).text(), /WITA/); const kode = (await (await kirim(['19:00', '20:00'])).json()).location.split('/')[2];
		const [{ j }] = await sql`select to_char(starts_at at time zone 'UTC', 'HH24:MI') j from invitations where code = ${kode}`; assert.equal(j, '11:00');
		await p.goto(`${ORIGIN}/a/${kode}`); await p.waitForSelector('text=19.00–20.00 WITA'); await foto(p, 'wita'); assert.equal((await api(p, `/a/${kode}/kartu?jenis=post`)).status(), 200);
		await p.goto(ORIGIN); await p.click('button:has-text("Pilih kota")'); await p.fill('dialog input[type=search]', 'band'); await p.click('dialog button:has-text("Kota Bandung")'); await p.waitForSelector('.lembar b:has-text("Belum ada ajakan di Kota Bandung")'); await foto(p, 'kota-kosong');
		await p.click('button:has-text("Kota Bandung")'); await foto(p, 'kota-pilih'); await p.click('dialog button:has-text("Makassar")'); await p.waitForSelector('.lembar h2'); await p.reload(); await p.waitForSelector('button:has-text("Makassar")'); await foto(p, 'kota-makassar');
		await p.goto(ORIGIN + '/buat'); await p.click('button.kafe'); await p.waitForSelector('.hasil button'); assert.match(await p.innerText('.hasil button >> nth=0'), /Makassar/); await p.click('.hasil button >> nth=0'); await p.waitForSelector('text=WITA (waktu kafenya)'); await foto(p, 'buat-wita', true);
		assert.equal((await api(p, '/api/kafe', { method: 'POST', data: { name: 'Kopi Laut', address: 'Tengah laut', lat: -9.9, lng: 97 } })).status(), 400); assert.deepEqual(p.galat, []); await aksi(p, `/a/${kode}?/batalkan`, { alasan: 'Uji selesai' });
	});
	await uji('kabari aku: pilih area lewat layar, area palsu ditolak', async () => {
		await eka.goto(ORIGIN); await eka.click('button:has-text("Kabari aku")'); await eka.waitForSelector('dialog select'); await eka.selectOption('dialog select', 'Kota Bandung'); await eka.waitForSelector('dialog button:text-is("Coblong")'); await eka.selectOption('dialog select', 'Jakarta Selatan'); await eka.click('dialog button:text-is("Tebet")'); await foto(eka, 'kabari'); await eka.click('text=Kabari aku di 1 area'); await eka.waitForSelector('text=Siap. Kami kabari');
		assert.equal((await area(fajar, ['Tebet|Jakarta Selatan'])).status(), 200); assert.equal((await area(fajar, ['Atlantis|Laut'])).status(), 400); assert.equal((await area(gita, ['Menteng|Jakarta Pusat'])).status(), 200); assert.equal((await area(citra, ['Tebet|Jakarta Selatan'])).status(), 200);
	});
	await uji('kabari aku: hanya yang areanya cocok dan bisa ikut, sekali saja, dan ada batas harian', async () => {
		const c = await buat(citra, { mulai: '08:00', selesai: '09:00', guests: 2, audience: 'cewek' }); assert.equal(typeof c, 'string', JSON.stringify(c)); await matang(c); await detik();
		await tunggu(async () => (await notif('eka@contoh.test', 'area')).length === 1, 75000); await detik(); await new Promise((r) => setTimeout(r, 6000));
		assert.equal((await notif('eka@contoh.test', 'area')).length, 1); assert.match((await notif('eka@contoh.test', 'area'))[0].title, /Tebet/);
		for (const x of ['fajar', 'gita', 'citra']) assert.equal((await notif(x + '@contoh.test', 'area')).length, 0, x); // khusus cewek, beda area, host sendiri
		await sql`insert into notifications (user_id, type, title, body, url) select user_id, type, title, body, url from notifications, generate_series(1, 2) where type = 'area'`;
		ramai = await buat(citra, { mulai: '20:00', selesai: '21:00', guests: 2 }); await matang(ramai); await detik(); await tunggu(async () => (await notif('fajar@contoh.test', 'area')).length === 1, 75000); assert.equal((await notif('eka@contoh.test', 'area')).length, 3);
	});
	await uji('daftar tunggu: hanya saat penuh, urut, dan tidak bisa membaca chat', async () => {
		assert.match(await pesan(await aksi(gita, `/a/${ramai}?/tunggu`, {})), /langsung gabung/);
		await aksi(sari, `/a/${ramai}?/gabung`, {}); await aksi(raka, `/a/${ramai}?/gabung`, {}); assert.equal((await sql`select count(*)::int n from participants p join invitations i on i.id = p.invitation_id where i.code = ${ramai} and p.status = 'joined'`)[0].n, 3);
		await eka.goto(ORIGIN); await eka.waitForSelector('.pin-peta.penuh'); await foto(eka, 'peta-penuh');
		await eka.goto(`${ORIGIN}/a/${ramai}`); await eka.click('text=Masuk daftar tunggu'); await eka.waitForSelector('text=Kamu nomor 1 di daftar tunggu'); await foto(eka, 'tunggu');
		assert.equal((await aksi(fajar, `/a/${ramai}?/tunggu`, {})).status(), 200); assert.equal((await aksi(gita, `/a/${ramai}?/tunggu`, {})).status(), 200);
		assert.equal((await api(eka, `/api/ajakan/${ramai}/pesan`)).status(), 404); assert.match(await pesan(await aksi(eka, `/a/${ramai}?/gabung`, {})), /penuh/);
		await citra.goto(`${ORIGIN}/a/${ramai}`); await citra.waitForSelector('text=3 orang di daftar tunggu'); await eka.goto(ORIGIN + '/ajakanku'); await eka.waitForSelector('.tanda:has-text("Daftar tunggu")');
	});
	await uji('daftar tunggu: tempat ditahan untuk yang terdepan, lalu diteruskan bila lewat', async () => {
		await aksi(raka, `/a/${ramai}?/keluar`, {}); assert.equal((await notif('eka@contoh.test', 'tempat-kosong')).length, 1); assert.equal((await notif('fajar@contoh.test', 'tempat-kosong')).length, 0);
		assert.match(await pesan(await aksi(raka, `/a/${ramai}?/gabung`, {})), /penuh/); assert.match(await pesan(await aksi(fajar, `/a/${ramai}?/gabung`, {})), /penuh/); // tidak bisa menyerobot
		await eka.goto(`${ORIGIN}/a/${ramai}`); await eka.waitForSelector('text=Tempatnya terbuka untukmu'); await foto(eka, 'tawaran');
		await sql`update participants set offered_until = now() - interval '1 second' where status = 'waiting' and offered_until is not null`; await detik(); await tunggu(async () => (await notif('fajar@contoh.test', 'tempat-kosong')).length === 1, 75000);
		assert.equal((await status(ramai, 'eka@contoh.test')).status, 'left'); assert.equal((await notif('eka@contoh.test', 'tunggu-lewat')).length, 1);
		assert.equal((await aksi(fajar, `/a/${ramai}?/gabung`, {})).status(), 200); assert.equal((await status(ramai, 'fajar@contoh.test')).status, 'joined'); assert.equal((await status(ramai, 'gita@contoh.test')).status, 'waiting');
		assert.equal((await notif('gita@contoh.test', 'tempat-kosong')).length, 0);
	});
	await uji('yang cuma antre tidak dianggap pernah berinteraksi saat melapor', async () => {
		await api(citra, `/api/ajakan/${ramai}/pesan`, { method: 'POST', data: { body: 'Halo semua' } }); await lapor(eka, await id('citra@contoh.test'), 'pelecehan', ramai); assert.equal((await sql`select status from users where email = 'citra@contoh.test'`)[0].status, 'active');
	});
	await uji('sudah pulang aman: ditanya sekali, hanya ke peserta', async () => {
		await lewat(ramai); await detik(); await tunggu(async () => (await status(ramai, 'gita@contoh.test')).status === 'left', 75000); await detik(); await tunggu(async () => (await notif('fajar@contoh.test', 'pulang')).length === 1, 75000);
		for (const x of ['citra', 'sari']) assert.equal((await notif(x + '@contoh.test', 'pulang')).length, 1, x); for (const x of ['eka', 'gita', 'raka']) assert.equal((await notif(x + '@contoh.test', 'pulang')).length, 0, x);
		await fajar.goto(ORIGIN + '/ajakanku'); await foto(fajar, 'ajakanku-aman'); await fajar.click('text=Sudah pulang aman?'); await fajar.waitForURL(/pulang$/); await foto(fajar, 'pulang'); await fajar.click('button:text-is("Aman")'); await fajar.waitForSelector('text=Syukurlah'); await foto(fajar, 'pulang-aman');
		await gita.goto(`${ORIGIN}/a/${ramai}/pulang`); assert.ok(!gita.url().endsWith('/pulang'));
	});
	await uji('tidak aman: moderator dikabari, nomor darurat tampil, dan permintaan tidak bisa hilang', async () => {
		await sari.goto(`${ORIGIN}/a/${ramai}/pulang`); await sari.click('text=Ada yang tidak beres'); await sari.waitForSelector('text=Kami sudah memberi tahu admin'); assert.equal(await sari.locator('a[href="tel:129"]').count(), 1); await foto(sari, 'pulang-bantu', true);
		assert.equal((await notif('pemilik@contoh.test', 'admin-aman')).length, 1); await sari.fill('[name=cerita]', 'Ada yang membuntuti sampai parkiran.'); await sari.click('text=Kirim ke admin'); await sari.waitForSelector('text=Ceritamu sudah kami terima');
		await sari.click('text=Sekarang aku sudah aman'); await tunggu(async () => /sudah aman/.test((await status(ramai, 'sari@contoh.test')).safe_note)); assert.equal((await status(ramai, 'sari@contoh.test')).safe, 'help');
		assert.ok(!(await (await api(fajar, `/a/${ramai}/pulang/__data.json`)).text()).includes('membuntuti'));
		await bos.goto(ORIGIN + '/admin/laporan'); await bos.waitForSelector('text=membuntuti'); await foto(bos, 'a-bantuan', true); await bos.fill('[name=catatan]', 'Sudah ditelepon, aman di rumah.'); await bos.click('text=Sudah ditangani'); await bos.waitForSelector('text=membuntuti', { state: 'detached' }); assert.equal((await sql`select count(*)::int n from audit_log where action = 'aman.ditangani'`)[0].n, 1);
	});
	await uji('paspor kafe: stempel dari ajakan selesai, gambar hanya milik sendiri', async () => {
		await fajar.goto(`${ORIGIN}/u/${await id('fajar@contoh.test')}/paspor`); await fajar.waitForSelector('svg[aria-label^="Stempel Kopi Kenangan"]'); await foto(fajar, 'paspor', true);
		const g = await api(fajar, '/paspor-gambar'); assert.equal(g.headers()['content-type'], 'image/png'); assert.equal((await sharp(await g.body()).metadata()).height, 1350); assert.equal((await api(gita, '/paspor-gambar')).status(), 404); assert.equal((await api(await orang(), '/paspor-gambar')).status(), 303);
		await gita.goto(`${ORIGIN}/u/${await id('gita@contoh.test')}/paspor`); await gita.waitForSelector('text=Stempel pertamamu');
	});
	await uji('paspor dan profil tetap terbuka bila dua kafe bernama dan berarea sama', async () => {
		const u = await id('fajar@contoh.test'), kafe = await sql`select id from places where (name, area) in (select name, area from places group by 1, 2 having count(*) > 1) order by name, area limit 2`; assert.equal(kafe.length, 2);
		for (const [i, k] of kafe.entries()) { const [v] = await sql`insert into invitations (code, host_id, category_id, place_id, starts_at, ends_at, guests, description, status) values (${'kembar' + i}, ${u}, 'ngopi', ${k.id}, now() - interval '5 days', now() - interval '4 days', 1, 'x', 'completed') returning id`; for (const [o, h] of [[u, true], [await id('gita@contoh.test'), false]]) await sql`insert into participants (invitation_id, user_id, is_host, status, attendance) values (${v.id}, ${o}, ${h}, 'joined', 'present')`; }
		await fajar.goto(`${ORIGIN}/u/${u}/paspor`); await fajar.waitForSelector('text=3 kafe'); assert.equal(await fajar.locator('svg[aria-label^="Stempel"]').count(), 3);
		await fajar.goto(`${ORIGIN}/u/${u}`); await fajar.click('[role=tab]:nth-child(2)'); await fajar.waitForSelector('text=Lihat paspor kafe');
	});
	await uji('foto berbingkai: hanya peserta setelah selesai, butuh persetujuan, dan foto tidak dikirim ke server', async () => {
		const nanti = await buat(raka, { mulai: '11:00', selesai: '12:00', guests: 2 }); await raka.goto(`${ORIGIN}/a/${nanti}/bingkai`); assert.ok(!raka.url().endsWith('/bingkai'));
		await gita.goto(`${ORIGIN}/a/${ramai}/bingkai`); assert.ok(!gita.url().endsWith('/bingkai')); assert.equal((await api(await orang(), `/a/${ramai}/bingkai`)).status(), 303);
		await fajar.goto(`${ORIGIN}/a/${ramai}`); await fajar.click('text=Bagikan foto berbingkai'); await fajar.waitForURL(/bingkai$/); await foto(fajar, 'bingkai-kosong', true);
		const tombol = (i) => fajar.locator('section[aria-label="Bagikan ke sosmed"] button').nth(i), kirim = []; fajar.on('request', (r) => { if (r.method() !== 'GET') kirim.push(r.url()); });
		await fajar.setInputFiles('input[type=file]', { name: 'rusak.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bukan foto') }); await fajar.waitForSelector('text=tidak bisa dibuka');
		// Kiri merah, kanan biru, dengan lokasi GPS di dalamnya.
		const merah = await sharp({ create: { width: 1000, height: 900, channels: 3, background: '#d01010' } }).png().toBuffer(), jpg = await sharp({ create: { width: 2000, height: 900, channels: 3, background: '#1010d0' } }).composite([{ input: merah, left: 0, top: 0 }]).withExif({ IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '6/1 14/1 0/1' } }).jpeg().toBuffer();
		await fajar.setInputFiles('input[type=file]', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpg }); await tombol(0).click(); await fajar.waitForSelector('text=Centang dulu');
		await fajar.check('label:has-text("Semua orang di foto") input'); await fajar.locator('canvas').scrollIntoViewIfNeeded(); await fajar.evaluate(() => scrollTo(0, 0)); const k = await fajar.locator('canvas').boundingBox(); await fajar.mouse.move(k.x + 60, k.y + 200); await fajar.mouse.down(); await fajar.mouse.move(k.x + 900, k.y + 200, { steps: 4 }); await fajar.mouse.up();
		for (const [g, u, h] of [['Kartu', 'Story', 1920], ['Polaroid', 'Post', 1350], ['Penuh', 'Post kotak', 1080]]) {
			await fajar.click(`.chip:text-is("${g}")`); await fajar.click(`.chip:text-is("${u}")`); const [d] = await Promise.all([fajar.waitForEvent('download'), tombol(u === 'Story' ? 0 : 1).click()]), b = await sharp(await d.path()), m = await b.metadata();
			assert.deepEqual([m.width, m.height, m.format, !!m.exif], [1080, h, 'jpeg', false]); const [r, , bl] = (await sharp(await d.path()).extract({ left: 540, top: Math.round(h * 0.4), width: 4, height: 4 }).stats()).channels.map((c) => c.mean); assert.ok(r > 150 && bl < 90, `${g}: ${r} ${bl}`); // digeser ke kanan: sisi merah yang terlihat
		}
		assert.deepEqual(kirim, []);
		// Menu berbagi HP ditiru: berkasnya harus ikut, dan membatalkan bukan galat.
		await fajar.addInitScript(() => { window.salinan = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.salinan.push(t); } } }); navigator.canShare = () => true; navigator.share = async (d) => { if (window.batal) throw new DOMException('batal', 'AbortError'); const b = await createImageBitmap(d.files[0]); window.kiriman = { type: d.files[0].type, w: b.width, h: b.height }; }; });
		const terkirim = async (h) => { await tunggu(() => fajar.evaluate((h) => window.kiriman?.h === h, h)); return fajar.evaluate(() => ({ ...window.kiriman, teks: window.salinan.at(-1) })); };
		await fajar.reload(); await fajar.setInputFiles('input[type=file]', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpg }); await fajar.waitForSelector('text=Ganti foto'); await tombol(0).click(); await fajar.waitForSelector('text=Centang dulu'); assert.equal(await fajar.evaluate(() => window.kiriman), undefined);
		// Satu ketukan: tombol Post mengirim ukuran post walau pratinjau sedang Story.
		await fajar.check('label:has-text("Semua orang di foto") input'); await tombol(1).click(); assert.deepEqual(await terkirim(1350), { type: 'image/jpeg', w: 1080, h: 1350, teks: 'Ngopi bareng di Kopi Kenangan. #NgopiBareng' });
		await fajar.uncheck('label:has-text("Tampilkan nama kafe") input'); await tombol(0).click(); assert.equal((await terkirim(1920)).teks, 'Ngopi bareng. #NgopiBareng'); await foto(fajar, 'sosmed-foto', true);
		await fajar.evaluate(() => { window.batal = true; }); await tombol(0).click(); await fajar.waitForTimeout(400); assert.equal(await fajar.locator('.pesan.salah').count(), 0);
	});
	await uji('kartu undangan dan paspor: Story dan Post, plus tautan langsung ke tiap sosmed', async () => {
		const kode = await buat(citra, { mulai: '17:00', selesai: '18:00', guests: 2 }); assert.equal(typeof kode, 'string', JSON.stringify(kode));
		for (const [j, h] of [['story', 1920], ['post', 1350], ['og', 630]]) assert.equal((await sharp(await (await api(gita, `/a/${kode}/kartu?jenis=${j}`)).body()).metadata()).height, h, j);
		await gita.goto(`${ORIGIN}/a/${kode}/bagikan`); const tautan = `${ORIGIN}/a/${kode}`, href = (n) => gita.locator(`.chip:text-is("${n}")`).getAttribute('href'); await foto(gita, 'sosmed-kartu', true);
		for (const [n, awal] of [['WhatsApp', 'https://wa.me/'], ['Facebook', 'https://www.facebook.com/sharer/'], ['X', 'https://x.com/intent/post'], ['Threads', 'https://www.threads.net/intent/post'], ['Telegram', 'https://t.me/share/url']]) { const u = await href(n); assert.ok(u.startsWith(awal), u); assert.ok([...new URL(u).searchParams.values()].some((v) => v.includes(tautan)), u); }
		const [d] = await Promise.all([gita.waitForEvent('download'), gita.locator('section[aria-label="Bagikan ke sosmed"] button').first().click()]); assert.equal((await sharp(await d.path()).metadata()).height, 1920);
		await fajar.goto(ORIGIN + '/u/' + (await id('fajar@contoh.test')) + '/paspor'); await fajar.locator('section[aria-label="Bagikan ke sosmed"] button').first().click(); await tunggu(() => fajar.evaluate(() => window.kiriman?.h === 1920)); await foto(fajar, 'sosmed-paspor', true);
	});
	await uji('pilih kafe di HP: baris tidak bertumpuk, dan tetap terlihat saat papan ketik terbuka', async () => {
		const [k] = await sql`select lat, lng from places where area = 'Tebet' order by id limit 1`, p = await akun('Hadi Ponsel', 'hadi@contoh.test', { ctx: { viewport: { width: 412, height: 780 }, hasTouch: true, isMobile: true, geolocation: { latitude: k.lat, longitude: k.lng }, permissions: ['geolocation'] } }), dikirim = []; p.on('request', (r) => { if (r.url().includes('/api/kafe?')) dikirim.push(new URL(r.url()).searchParams); });
		await p.goto(ORIGIN + '/buat'); await p.click('button.kafe'); await p.waitForSelector('.hasil button'); assert.equal(await p.evaluate(() => document.activeElement?.tagName), 'BUTTON'); await p.fill('dialog input[type=search]', 'Tebet'); await p.waitForFunction(() => { const b = [...document.querySelectorAll('.hasil button')]; return b.length > 20 && b.every((x) => /Tebet/i.test(x.textContent)); });
		const lebih = await p.$$eval('.hasil button', (b) => b.filter((x) => x.scrollHeight > x.clientHeight + 1).length); assert.equal(lebih, 0); const km = await p.$$eval('.hasil button > .mini:last-child', (b) => b.map((x) => parseFloat(x.textContent.replace(',', '.')) / (/km/.test(x.textContent) ? 1 : 1000))); assert.ok(km.length > 20); assert.deepEqual(km, [...km].sort((a, b) => a - b)); await foto(p, 'pilih-kafe');
		assert.ok(dikirim.length && dikirim.every((q) => /^-?\d+\.\d{2}$/.test(q.get('lat') ?? '0.00')), 'lokasi yang dikirim harus dibulatkan');
		await p.setViewportSize({ width: 412, height: 440 }); await p.waitForTimeout(150); const [d, i, h] = await Promise.all(['dialog[open]', 'dialog input[type=search]', '.hasil button >> nth=1'].map((x) => p.locator(x).boundingBox())); assert.ok(d.y >= 0 && d.y + d.height <= 440 && i.y > 0 && i.y + i.height < 200 && h.y + h.height < 440, JSON.stringify([d, i, h])); await foto(p, 'papan-ketik'); await p.setViewportSize({ width: 412, height: 780 });
		await p.goto(ORIGIN); await p.waitForResponse((r) => r.url().includes('/api/kafe/peta')); await p.click('[aria-label="Ke lokasiku"]'); let lalu = ''; await tunggu(async () => { const b = JSON.stringify(await p.locator('.titik-saya').boundingBox()); await p.waitForTimeout(400); const diam = b === lalu && b !== 'null'; lalu = b; return diam; }, 15000);
		await tunggu(async () => { const b = await p.locator('.titik-saya').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); return p.waitForSelector('text=Ajak ngopi di sini', { timeout: 1500 }).then(() => true, () => false); }, 15000); await foto(p, 'kafe-peta');
		await p.click('text=Ajak ngopi di sini'); await p.waitForURL(/buat\?kafe=/); assert.ok(await p.inputValue('input[name=kafe]')); await p.waitForSelector('text=/\\w+, \\d+ \\w+ \\d{4} · /'); assert.equal((await api(p, '/api/kafe/peta?w=100&s=-8&e=120&n=0&z=5')).status(), 400); assert.deepEqual(p.galat, []);
	});
	await uji('peta pas satu layar di HP dan desktop, walau ada baris peringatan di atasnya', async () => {
		const p = await akun('Lala Layar', 'lala@contoh.test', { gender: 'cewek' }); await sql`update users set linkedin = null, linkedin_cek = null, gender = null where email = 'lala@contoh.test'`;
		for (const [w, h] of [[360, 640], [390, 844], [820, 1180], [1280, 720], [1897, 911]]) {
			await p.setViewportSize({ width: w, height: h }); await p.goto(ORIGIN); await p.waitForSelector('.status.kuning'); assert.equal(await p.locator('.status').count(), 1); const ukur = () => p.evaluate(() => { const b = (s) => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect() : null; }, nav = b('.bawah'), alas = nav ? nav.top : innerHeight; return { gulir: document.documentElement.scrollHeight - innerHeight, peta: b('.petak') && Math.round(alas - b('.petak').bottom), lembar: b('.lembar') && Math.round(alas - b('.lembar').bottom), alat: b('.alat') && b('.alat').bottom <= alas, atas: b('.saring').top >= b('.status').bottom, lega: b('.lembar') ? Math.round(b('.lembar').top - b('.geser').bottom) : 999 }; });
			const u = await ukur(); assert.ok(u.gulir <= 0 && u.peta === 0 && u.alat && u.atas && u.lega > 60 && (u.lembar === null || u.lembar === 0), `${w}x${h} ${JSON.stringify(u)}`); await foto(p, `layar-${w}`);
			if (w < 900) { await p.click('[aria-label="Tampilkan daftar"]'); assert.ok((await ukur()).gulir <= 0); assert.equal(await p.locator('.list').evaluate((e) => getComputedStyle(e).overflowY), 'auto'); if (w === 390) await foto(p, 'layar-daftar'); }
		}
	});
	await uji('halaman masuk pas satu layar tanpa digulir, dan tidak ada halaman yang melebar', async () => {
		const p = await orang(), lebih = () => p.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]);
		for (const [w, h] of [[320, 568], [360, 600], [390, 664], [412, 720], [430, 932], [820, 1100], [1280, 600], [1366, 657], [1897, 911]]) {
			await p.setViewportSize({ width: w, height: h }); await p.goto(ORIGIN + '/masuk'); assert.deepEqual(await lebih(), [0, 0], `masuk ${w}x${h}`); assert.ok(await p.locator('a:has-text("Lanjut dengan Google")').isVisible());
			for (const u of ['/tentang', '/legal/aturan-main']) { await p.goto(ORIGIN + u); assert.equal((await lebih())[1], 0, `${u} ${w}`); }
		}
	});
	await uji('chat di desktop: daftar di kiri, pindah ruang tidak mencampur pesan', async () => {
		const satu = await buat(raka, { mulai: '15:00', selesai: '16:00', guests: 2 }), dua = await buat(sari, { mulai: '18:30', selesai: '19:30', guests: 2, q: 'anomali' }); await aksi(gita, `/a/${satu}?/gabung`, {}); await aksi(gita, `/a/${dua}?/gabung`, {});
		const isi = (p, k, body) => api(p, `/api/ajakan/${k}/pesan`, { method: 'POST', data: { body } }); await isi(raka, satu, 'Ini ruang pertama'); await isi(sari, dua, 'Ini ruang kedua');
		await gita.setViewportSize({ width: 1366, height: 768 }); await gita.goto(ORIGIN + '/chat'); await gita.waitForSelector('text=Pilih chat di sebelah kiri'); await foto(gita, 'chat-panel');
		await gita.click(`a[href="/a/${satu}/chat"]`); await gita.waitForSelector('[role=log] >> text=Ini ruang pertama'); await gita.click(`a[href="/a/${dua}/chat"]`); await gita.waitForSelector('[role=log] >> text=Ini ruang kedua'); assert.equal(await gita.locator('[role=log] >> text=Ini ruang pertama').count(), 0);
		await isi(sari, dua, 'Pesan susulan'); await gita.waitForSelector('[role=log] >> text=Pesan susulan'); await gita.fill('[aria-label="Tulis pesan"]', 'Siap!'); await gita.keyboard.press('Enter'); await gita.waitForSelector('[role=log] >> text=Siap!'); assert.equal((await sql`select i.code from messages m join invitations i on i.id = m.invitation_id where m.body = 'Siap!'`)[0].code, dua);
		await gita.setViewportSize({ width: 390, height: 844 }); assert.equal(await gita.locator('aside').isVisible(), false); await aksi(raka, `/a/${satu}?/batalkan`, { alasan: 'Uji' }); await gita.waitForSelector('.toast >> text=dibatalkan'); await foto(gita, 'toast'); await gita.click('[aria-label="Kembali ke daftar chat"]'); await gita.waitForURL(ORIGIN + '/chat');
	});
	await uji('SEO: halaman umum terbuka untuk mesin pencari, ajakan dan akun tidak', async () => {
		const t = await orang(), teks = async (u) => (await api(t, u)).text(), meta = (h, n) => h.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`))?.[1];
		const robot = await teks('/robots.txt'); assert.match(robot, /Sitemap: http.*\/sitemap\.xml/); assert.ok(!/Disallow: \/(a\/?|og\.png)?\n/.test(robot), robot);
		const peta = [...(await teks('/sitemap.xml')).matchAll(/<loc>([^<]+)/g)].map((m) => m[1].replace(ORIGIN, '')); assert.ok(peta.includes('/tentang') && peta.includes('/legal/privasi')); assert.ok(!peta.some((x) => /^\/(a|u)\//.test(x)));
		const judul = new Set(); for (const u of peta) { const r = await api(t, u), h = await r.text(); assert.equal(r.status(), 200, u); for (const n of ['description', 'og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) assert.ok(meta(h, n), `${u} ${n}`); assert.ok(!meta(h, 'robots').includes('noindex'), u); assert.equal((h.match(/<title>/g) ?? []).length, 1); assert.ok(h.includes(`<link rel="canonical" href="${ORIGIN}${u}"`), u); assert.ok(meta(h, 'description').length <= 170, u); judul.add(h.match(/<title>([^<]+)/)[1]); }
		assert.equal(judul.size, peta.length); assert.equal((await api(t, '/')).headers().location, '/masuk'); assert.ok((await teks('/masuk?next=%2Fbuat')).includes(`href="${ORIGIN}/masuk"`));
		await t.goto(ORIGIN + '/tentang'); const ld = JSON.parse(await t.locator('script[type="application/ld+json"]').innerText()); assert.equal(ld['@graph'][1]['@type'], 'FAQPage'); assert.equal(await t.locator('details').count(), ld['@graph'][1].mainEntity.length); await foto(t, 'tentang', true); assert.deepEqual(t.galat, []);
	});
	await uji('pratinjau ajakan: tanggal pasti, isi aman, gambar terbuka, dan tidak masuk mesin pencari', async () => {
		const k = await buat(eka, { mulai: '12:00', selesai: '13:00', guests: 2, description: 'Ngobrol "film" <b>& buku</b>' }); assert.equal(typeof k, 'string', JSON.stringify(k)); const t = await orang(), h = await (await api(t, `/a/${k}`)).text(), og = (n) => h.match(new RegExp(`property="og:${n}" content="([^"]*)"`))[1];
		assert.match(og('title'), /^Ngopi bareng di Kopi Kenangan.* \d{4}$/); assert.ok(!/besok|hari ini/i.test(og('title') + og('description'))); assert.match(og('description'), /12\.00–13\.00 WIB, diajak Eka P\. Masih ada 2 tempat/); assert.match(h, /name="robots" content="noindex"/); assert.equal((h.match(/name="robots"/g)).length, 1); assert.ok(!h.includes('<b>&'));
		const g = await api(t, og('image').replaceAll('&amp;', '&').replace(ORIGIN, '')); assert.equal(g.status(), 200); assert.equal(g.headers()['x-robots-tag'], 'noindex'); const b = await g.body(); assert.ok(b.length < 300000, String(b.length)); assert.equal((await sharp(b).metadata()).width, 1200);
	});
	await uji('SEO diatur dari admin: judul, kode Google, dan mati total', async () => {
		await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.fill('[name="seo.title"]', 'Teman ngopi di Jakarta'); await bos.fill('[name="seo.googleVerification"]', '<meta name="google-site-verification" content="kode_uji-123" />'); await bos.uncheck('[name="seo.index"]'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=berlaku.');
		const t = await orang(); await tunggu(async () => /Teman ngopi di Jakarta/.test(await (await api(t, '/masuk')).text()), 15000); const h = await (await api(t, '/masuk')).text(); assert.match(h, /google-site-verification" content="kode_uji-123"/); assert.match(h, /name="robots" content="noindex"/); assert.equal((await api(t, '/sitemap.xml')).status(), 404);
	});
	await uji('tidak ada galat di browser maupun server', async () => { assert.deepEqual([raka, sari, bos, citra, eka, fajar, gita].flatMap((p) => p.galat), []); assert.deepEqual(log.split('\n').filter((l) => /error|gagal/i.test(l)), []); });
} catch (e) { skor.gagal++; console.log('BERHENTI:', e.message, '\n', log.slice(-3000)); }
await tutup();
