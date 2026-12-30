// Uji ujung ke ujung: username LinkedIn, pengecekan manual, kirim ulang, kunci nama, dan pembaruan naskah legal.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { aksi, akun, api, buat, daftar, foto, id, log, masuk, mulai, orang, ORIGIN, skor, sql, totp, tunggu, tutup, uji } from './bantu.mjs';
const baris = async (email) => (await sql`select * from users where email = ${email}`)[0], kirim = (p, data) => api(p, '/api/linkedin', { method: 'PUT', data });
try {
	await mulai();
	console.log('LinkedIn');
	const bos = await akun('Pemilik Ngubar', 'pemilik@contoh.test', { ctx: { viewport: { width: 1500, height: 900 } } });
	await bos.goto(ORIGIN + '/admin/pengguna'); await bos.fill('[name=kode]', totp((await bos.innerText('b[style]')).replace(/\s/g, ''))); await bos.click('button:has-text("Masuk ke admin")'); await bos.waitForURL(ORIGIN + '/admin');
	await uji('login LinkedIn sudah tidak ada', async () => { const p = await orang(); await p.goto(ORIGIN + '/masuk'); assert.equal(await p.locator('text=LinkedIn dulu').count(), 0); assert.equal(await p.locator('a[href*="/auth/linkedin"]').count(), 0); assert.equal((await api(p, '/auth/linkedin')).status(), 404); });
	await uji('wajib diisi saat daftar, tautan dirapikan, yang ngawur ditolak', async () => {
		const p = await orang(); await masuk(p, 'google', 'Anes Yafri', 'anes@contoh.test'); await p.waitForURL(/daftar/); assert.equal(await p.inputValue('[name=nama]'), 'Anes Yafri'); await p.fill('[name=linkedin]', 'anesyafri'); await p.waitForSelector('a[href="https://www.linkedin.com/in/anesyafri/"]'); await foto(p, 'li-daftar', true);
		const isi = (linkedin) => aksi(p, '/daftar', { nama: 'Anes Yafri', bio: 'Suka kopi susu.', lahir: '1995-01-01', nomor: '081277776666', gender: 'cowok', setuju: 'on', linkedin }); assert.equal(await p.locator('input[name=gender]').count(), 2); assert.equal((await aksi(p, '/daftar', { nama: 'Anes Yafri', bio: 'Suka kopi susu.', lahir: '1995-01-01', nomor: '081277776666', gender: 'rahasia', setuju: 'on', linkedin: 'anesyafri' })).status(), 400); for (const x of ['', 'https://jahat.example/in/anes']) assert.equal((await isi(x)).status(), 400);
	});
	const anes = await orang(); await masuk(anes, 'google', 'Anes Yafri', 'anes@contoh.test'); await daftar(anes, { nomor: '081277776666', linkedin: 'https://www.linkedin.com/in/anesyafri/' });
	const dina = await akun('Dina Kartika', 'dina@contoh.test', { gender: 'cewek', linkedin: 'dina-kartika' }), eko = await akun('Eko Saputro', 'eko@contoh.test', { linkedin: 'kopisusu' });
	let kode;
	await uji('langsung bisa beraktivitas selama menunggu, dan admin dikabari sekali', async () => {
		kode = await buat(anes, { guests: 2 }); assert.equal(typeof kode, 'string', JSON.stringify(kode)); assert.equal((await aksi(dina, `/a/${kode}?/gabung`, {})).status(), 200); assert.equal((await baris('anes@contoh.test')).linkedin_cek, 'tunggu');
		assert.ok((await sql`select count(*)::int n from notifications where type = 'admin-linkedin'`)[0].n <= 1);
	});
	await uji('username yang sama tidak bisa dipakai dua akun', async () => { const r = await kirim(dina, { linkedin: 'AnesYafri' }); assert.equal(r.status(), 400); assert.match((await r.json()).message, /sudah dipakai/); });
	await uji('tautan hanya terlihat teman seajakan', async () => {
		await dina.goto(`${ORIGIN}/a/${kode}`); await dina.waitForSelector('a[href="https://www.linkedin.com/in/anesyafri/"]'); for (const x of [`/a/${kode}`, `/u/${await id('anes@contoh.test')}`]) assert.ok(!(await (await api(eko, x)).text()).includes('anesyafri'), x);
	});
	await uji('admin mengecek: petunjuk nama, setujui satu ketuk, tanda tampil', async () => {
		await bos.goto(ORIGIN + '/admin/linkedin'); await foto(bos, 'a-linkedin', true); const k = (n) => bos.locator('section.kotak', { hasText: n }); assert.equal(await k('Eko Saputro').locator('text=tidak mirip nama').count(), 1); assert.equal(await k('Anes Yafri').locator('text=tidak mirip nama').count(), 0);
		// Tombolnya membuka jendela yang menutupi panel kanan, dan jendela yang sama dipakai lagi untuk orang berikutnya.
		await bos.context().route('https://www.linkedin.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>profil</title>' })); const [w] = await Promise.all([bos.waitForEvent('popup'), k('Anes Yafri').locator('text=Buka LinkedIn').click()]); await w.waitForURL('https://www.linkedin.com/in/anesyafri/');
		await k('Dina Kartika').locator('text=Buka LinkedIn').click(); await w.waitForURL('https://www.linkedin.com/in/dina-kartika/'); assert.equal(bos.context().pages().length, 2); await bos.evaluate(() => scrollTo(0, 0)); await foto(bos, 'a-linkedin'); await w.close();
		await k('Anes Yafri').locator('button:text-is("Setujui")').click(); await bos.waitForSelector('text=Anes Yafri disetujui'); assert.equal((await baris('anes@contoh.test')).linkedin_cek, 'disetujui'); await dina.goto(`${ORIGIN}/a/${kode}`); await dina.waitForSelector('text=LinkedIn dicek');
		assert.equal((await aksi(anes, '/admin/linkedin?/putuskan', { id: await id('eko@contoh.test'), ok: '1' })).status(), 404);
	});
	const tolak = async (n) => { await bos.goto(ORIGIN + '/admin/linkedin'); const k = bos.locator('section.kotak', { hasText: n }); await k.locator('button:text-is("Tolak")').click(); await k.locator('text=Tolak, minta kirim ulang').click(); await bos.waitForSelector('text=diminta mengirim ulang'); };
	await uji('ditolak: tertahan sampai mengirim data yang diperbaiki', async () => {
		await tolak('Eko Saputro'); assert.notEqual(typeof (await buat(eko)), 'string'); assert.equal((await aksi(eko, `/a/${kode}?/gabung`, {})).status(), 400);
		await eko.goto(ORIGIN); await eko.waitForSelector('text=LinkedIn-mu perlu diperbaiki'); await eko.click('text=Isi sekarang'); await eko.waitForSelector('text=Nama di LinkedIn berbeda'); await foto(eko, 'li-ditolak', true);
		assert.match((await (await kirim(eko, { linkedin: 'kopisusu', nama: 'Eko Saputro' })).json()).message, /sama dengan yang ditolak/);
		await eko.fill('#linkedin input[placeholder^="Cek username"]', 'eko-saputro'); await eko.click('button:text-is("Kirim ulang")'); await eko.waitForSelector('text=Menunggu dicek'); assert.equal((await aksi(eko, `/a/${kode}?/gabung`, {})).status(), 200);
	});
	await uji('dua kali ditolak: kiriman berikutnya harus disetujui dulu', async () => {
		await tolak('Eko Saputro'); assert.equal((await kirim(eko, { linkedin: 'eko-saputro-2', nama: 'Eko Saputro' })).status(), 200); const r = await buat(eko, { mulai: '17:00', selesai: '18:00' }); assert.match(JSON.stringify(r), /sedang dicek ulang/);
		await bos.goto(ORIGIN + '/admin/linkedin'); await bos.locator('section.kotak', { hasText: 'Eko Saputro' }).locator('button:text-is("Setujui")').click(); await bos.waitForSelector('text=Eko Saputro disetujui'); assert.equal(typeof (await buat(eko, { mulai: '17:00', selesai: '18:00' })), 'string');
	});
	const png = () => sharp({ create: { width: 300, height: 300, channels: 3, background: '#3a7' } }).png().toBuffer(), ganti = (p, nama) => aksi(p, '/akun?/profil', { nama, bio: 'Suka kopi susu.', kota: '' });
	await uji('sudah disetujui: nama dan username terkunci, foto tetap bisa diganti', async () => {
		await anes.goto(ORIGIN + '/akun'); assert.equal(await anes.locator('[name=nama]').getAttribute('readonly'), ''); assert.equal(await anes.locator('#linkedin input').count(), 0); await anes.waitForSelector('text=jadi keduanya terkunci. Ada yang salah? Hubungi admin.'); await anes.setInputFiles('[name=foto]', { name: 'a.png', mimeType: 'image/png', buffer: await png() }); await foto(anes, 'li-akun', true); await anes.click('text=Simpan profil'); await anes.waitForSelector('text=Profil tersimpan.');
		const g = await ganti(anes, 'Nama Lain'); assert.equal(g.status(), 400); assert.match(await g.text(), /sudah dicek bersama LinkedIn/); assert.equal((await kirim(anes, { linkedin: 'orang-lain' })).status(), 400); assert.equal((await kirim(anes, { linkedin: 'orang-lain', nama: 'Nama Lain' })).status(), 400);
		const b = await baris('anes@contoh.test'); assert.deepEqual([b.full_name, b.linkedin, b.linkedin_cek, !!b.avatar_key], ['Anes Yafri', 'anesyafri', 'disetujui', true]);
	});
	await uji('masih menunggu: nama bisa diganti, dan ada batasnya', async () => {
		assert.equal((await ganti(dina, 'Dina 123')).status(), 400); for (const n of ['Dina Kartika Sari', 'Dina Kartika', 'Dina Kartini']) assert.equal((await ganti(dina, n)).status(), 200, n); assert.match(await (await ganti(dina, 'Dina Lagi')).text(), /Jatah ganti nama/); assert.equal((await baris('dina@contoh.test')).linkedin_nama, 'Dina Kartini');
	});
	await uji('persetujuan untuk data yang sudah berubah ditolak', async () => { const r = await aksi(bos, '/admin/linkedin?/putuskan', { id: await id('dina@contoh.test'), linkedin: 'dina-kartika', nama: 'Dina Kartika', ok: '1' }); assert.equal(r.status(), 409); });
	await uji('admin bisa membuka kuncinya, dan membetulkan nama tanpa melepas tanda', async () => {
		const uid = await id('anes@contoh.test'), data = (nama) => aksi(bos, `/admin/pengguna/${uid}?/data`, { nama, lahir: '1998-03-14', gender: 'cowok' }); assert.equal((await data('Anes Yafri Pratama')).status(), 200); assert.equal((await baris('anes@contoh.test')).linkedin_cek, 'disetujui');
		assert.equal((await aksi(bos, '/admin/linkedin?/putuskan', { id: uid, linkedin: 'anesyafri', nama: 'Anes Yafri Pratama', ok: '0', alasan: 'Diminta ganti LinkedIn' })).status(), 200); assert.equal((await kirim(anes, { linkedin: 'anes-yafri', nama: 'Anes Yafri' })).status(), 200); assert.equal((await baris('anes@contoh.test')).linkedin_cek, 'tunggu');
	});
	await uji('siapa kamu wajib diisi saat daftar', async () => {
		const p = await orang(); await masuk(p, 'google', 'Tanpa Bio', 'tanpabio@contoh.test'); const kirimDaftar = (bio) => aksi(p, '/daftar', { nama: 'Tanpa Bio', lahir: '1995-01-01', nomor: '081277770009', gender: 'cowok', linkedin: 'tanpa-bio', setuju: 'on', ...(bio === undefined ? {} : { bio }) });
		for (const b of [undefined, '', '     ', 'Halo']) { const r = await kirimDaftar(b); assert.equal(r.status(), 400); assert.match(await r.text(), /minimal 10 karakter/); } assert.equal((await baris('tanpabio@contoh.test')).onboarded_at, null);
	});
	await uji('siapa kamu: diisi saat daftar, tampil di profil, kartu peta, dan ajakan, tetapi tidak ke tamu', async () => {
		const bio = 'Barista akhir pekan. Suka film horor.', p = await orang(); await masuk(p, 'google', 'Hana Putri', 'hana@contoh.test'); assert.equal(await p.getAttribute('[name=bio]', 'required'), ''); await p.fill('[name=bio]', 'WA aku 081234567890'); await p.fill('[name=linkedin]', 'hana-putri'); await p.fill('[name=lahir]', '1998-03-14'); await p.fill('[name=nomor]', '081299990001'); await p.locator('input[name=gender][value=cewek]').check({ force: true }); await p.check('[name=setuju]');
		await p.click('text=Mulai ngubar'); await p.waitForSelector('text=Jangan tulis nomor HP'); await p.fill('[name=bio]', bio); await foto(p, 'daftar-bio', true); await p.click('text=Mulai ngubar'); await p.waitForURL((u) => u.pathname === '/'); assert.equal((await baris('hana@contoh.test')).bio, bio);
		const profil = (b) => aksi(p, '/akun?/profil', { nama: 'Hana Putri', bio: b, kota: '' }); assert.match(await (await profil('')).text(), /minimal 10 karakter/); assert.equal((await profil('Hai')).status(), 400); await sql`update users set bio = '' where email = 'hana@contoh.test'`; assert.equal((await profil('')).status(), 200); assert.equal((await profil(bio)).status(), 200);
		const k = await buat(p, { guests: 2 }); assert.equal(typeof k, 'string', JSON.stringify(k)); await dina.goto(ORIGIN); await dina.click(`button.pin-peta >> nth=0`).catch(() => {}); await dina.waitForSelector(`.lembar .bio:has-text("${bio}")`); await foto(dina, 'bio-peta'); await dina.goto(`${ORIGIN}/a/${k}`); await dina.waitForSelector(`text=${bio}`); await foto(dina, 'bio-ajakan'); await dina.goto(`${ORIGIN}/u/${await id('hana@contoh.test')}`); await dina.waitForSelector('text=Siapa Hana?'); await foto(dina, 'bio-profil');
		const t = await orang(); await t.goto(`${ORIGIN}/a/${k}`); assert.ok(!(await t.content()).includes('Barista')); await aksi(p, `/a/${k}?/batalkan`, { alasan: 'Uji' });
	});
	await uji('akun yang ditutup: username LinkedIn-nya tidak bisa dipakai lagi', async () => { await eko.goto('about:blank'); await aksi(bos, `/admin/pengguna/${await id('eko@contoh.test')}?/sanksi`, { jenis: 'close', alasan: 'Uji penutupan' }); assert.equal((await kirim(dina, { linkedin: 'eko-saputro-2' })).status(), 400); });
	await uji('akun lama tanpa gender diminta memilih, sekali saja', async () => {
		await sql`update users set gender = null where email = 'dina@contoh.test'`; assert.match(JSON.stringify(await buat(dina, { mulai: '08:00', selesai: '09:00' })), /cewek atau cowok/); await dina.goto(ORIGIN); await dina.click('text=Pilih sekarang'); await dina.click('#gender button:text-is("Cewek")'); await dina.waitForSelector('text=Tersimpan.');
		await aksi(dina, '/akun?/gender', { gender: 'cowok' }); assert.equal((await baris('dina@contoh.test')).gender, 'cewek'); assert.equal(typeof (await buat(dina, { mulai: '08:00', selesai: '09:00' })), 'string');
	});
	await uji('pemilik menghapus pengguna: data hilang, ajakan batal, dan bisa ditolak mendaftar lagi', async () => {
		const uid = await id('dina@contoh.test'), kd = (await sql`select code from invitations where host_id = ${uid} and status = 'open'`)[0].code; await aksi(anes, `/a/${kd}?/gabung`, {}); const hapus = (p, u, f) => aksi(p, `/admin/pengguna/${u}?/hapus`, f);
		assert.equal((await hapus(bos, uid, { yakin: 'ya' })).status(), 400); assert.equal((await hapus(anes, uid, { yakin: 'HAPUS' })).status(), 404); assert.equal((await hapus(bos, await id('pemilik@contoh.test'), { yakin: 'HAPUS' })).status(), 400);
		await sql`update users set role = 'moderator' where email = 'anes@contoh.test'`; const mod = await hapus(anes, uid, { yakin: 'HAPUS' }); assert.notEqual(mod.status(), 200); await sql`update users set role = 'user' where email = 'anes@contoh.test'`;
		await dina.goto('about:blank'); // sambungan langsungnya ditutup dulu; setelah dihapus, server memang menolaknya
		await bos.goto(`${ORIGIN}/admin/pengguna/${uid}`); await bos.click('summary'); await bos.check('[name=tolak]'); await bos.fill('[name=yakin]', 'hapus'); await foto(bos, 'a-hapus', true); await bos.click('button:text-is("Hapus permanen")'); await bos.waitForSelector('text=Pengguna dihapus permanen');
		assert.equal(await id('dina@contoh.test'), undefined); assert.equal((await sql`select 1 from invitations where code = ${kd}`).length, 0); assert.equal((await sql`select count(*)::int n from notifications where type = 'batal' and user_id = ${await id('anes@contoh.test')}`)[0].n, 1);
		await dina.goto(ORIGIN); assert.match(dina.url(), /masuk/); const p = await orang(); await masuk(p, 'google', 'Dina Kartika', 'dina@contoh.test'); assert.match(p.url(), /ditolak/);
	});
	await uji('tidak ada galat di browser maupun server', async () => { assert.deepEqual([bos, anes, dina, eko].flatMap((p) => p.galat), []); assert.deepEqual(log.split('\n').filter((l) => /error|gagal/i.test(l)), []); });
} catch (e) { skor.gagal++; console.log('BERHENTI:', e.message, '\n', log.slice(-3000)); }
await tutup();
