// Uji ujung ke ujung: pemasangan baru tanpa Google dan LinkedIn. Pemilik masuk dengan kata sandi, lalu uji coba bersama penguji.
import assert from 'node:assert/strict';
process.env.E2E_TANPA_OIDC = '1';
const { aksi, api, buat, daftar, ENV, foto, log, mulai, orang, ORIGIN, run, skor, sql, totp, tunggu, tutup, uji } = await import('./bantu.mjs');
const EMAIL = 'pemilik@contoh.test', BARU = 'kopi susu gula aren';
const masukLokal = async (p, email, sandi) => { await p.goto(ORIGIN + '/masuk'); if (!(await p.locator('details[open]').count())) await p.click('summary'); await p.fill('[name=email]', email); await p.fill('[name=sandi]', sandi); await p.click('button:text-is("Masuk")'); };
const gantiSandi = async (p, baru, lama) => { if (lama) await p.fill('[name=lama]', lama); await p.fill('[name=baru]', baru); await p.fill('[name=ulang]', baru); await p.click('text=Simpan kata sandi'); };
const buatAkun = (...a) => run('node', ['scripts/buat-akun.mjs', ...a], ENV), sandiDari = (s) => s.match(/Sandi\s+: (\S+)/)[1];
try {
	await mulai();
	console.log('Login lokal dan mode uji coba');
	const bos = await orang({ viewport: { width: 1360, height: 900 } }), ani = await orang(), budi = await orang(); let sandi, sementara;
	await uji('sebelum ada akun lokal, formulirnya tidak ditawarkan', async () => { await bos.goto(ORIGIN + '/masuk'); await bos.waitForSelector('text=Login belum diatur'); assert.equal(await bos.locator('[name=sandi]').count(), 0); });
	await uji('akun pemilik dibuat dari server, sekali saja', async () => {
		sandi = sandiDari(await buatAkun(EMAIL, '--bila-belum')); assert.match(sandi, /^[a-z0-9]{5}(-[a-z0-9]{5}){2}$/); assert.match(await buatAkun(EMAIL, '--bila-belum'), /sudah ada/);
		assert.equal((await sql`select role from users`)[0].role, 'owner'); assert.ok(!JSON.stringify(await sql`select * from passwords`).includes(sandi));
	});
	await uji('sandi salah dan email tak dikenal mendapat jawaban yang sama', async () => { const m = []; for (const e of [EMAIL, 'tidak@ada.test']) { await masukLokal(bos, e, 'salah-semua'); m.push(await bos.innerText('.pesan.salah')); await bos.goto('about:blank'); } assert.equal(m[0], m[1]); });
	await uji('sandi sementara wajib diganti sebelum membuka apa pun', async () => {
		await masukLokal(bos, EMAIL, sandi); await bos.waitForURL(/\/(sandi|daftar)/); await bos.goto(ORIGIN + '/daftar'); assert.ok(bos.url().endsWith('/sandi')); assert.equal((await api(bos, '/api/area')).status(), 401); await foto(bos, 'sandi');
		await gantiSandi(bos, 'pendek'); assert.ok(bos.url().endsWith('/sandi')); await gantiSandi(bos, 'aaaaaaaaaaaa'); await bos.waitForSelector('text=terlalu mudah'); await gantiSandi(bos, sandi); await bos.waitForSelector('text=berbeda dari sebelumnya'); await gantiSandi(bos, BARU); await bos.waitForURL(/daftar/);
	});
	await uji('pemilik mendaftar, masuk admin dengan dua langkah, dan bisa mengisi kunci Google', async () => {
		await daftar(bos, { nama: 'Pemilik Ngubar', nomor: '081234500001' }); await bos.goto(ORIGIN + '/admin/pengguna'); await bos.fill('[name=kode]', totp((await bos.innerText('b[style]')).replace(/\s/g, ''))); await bos.click('button:has-text("Masuk ke admin")'); await bos.waitForURL(ORIGIN + '/admin');
		await bos.waitForSelector('text=Mau uji coba dulu?'); await foto(bos, 'a-coba', true);
		await bos.goto(ORIGIN + '/admin/integrasi'); await bos.fill('[name=GOOGLE_CLIENT_ID]', 'id-uji'); await bos.fill('[name=GOOGLE_CLIENT_SECRET]', 'rahasia-uji'); await bos.click('button:has-text("Simpan Google")'); await bos.waitForSelector('text=Tersimpan terenkripsi');
		const p = await orang(); await p.goto(ORIGIN + '/masuk'); await p.waitForSelector('text=Lanjut dengan Google'); assert.equal(await p.locator('details[open]').count(), 0);
	});
	await uji('pemilik tidak bisa mengunci dirinya sendiri', async () => { await bos.goto(ORIGIN + '/admin/konfigurasi'); await bos.uncheck('[name="account.localLogin"]'); await bos.click('text=Simpan & terapkan'); await bos.waitForSelector('text=Hubungkan dulu akunmu'); });
	await uji('akun penguji dibuat dari admin, dan akun lain tidak bisa diambil alih', async () => {
		await bos.goto(ORIGIN + '/admin/pengguna'); const buatkan = async (nama, email) => { await bos.goto(ORIGIN + '/admin/pengguna'); await bos.click('summary'); await bos.fill('[name=nama]', nama); await bos.fill('[name=email]', email); await bos.click('button:text-is("Buat akun")'); };
		sementara = {}; for (const [k, nama] of [['ani', 'Ani Lestari'], ['budi', 'Budi Santoso']]) { await buatkan(nama, k + '@contoh.test'); sementara[k] = await bos.innerText('code'); } assert.equal(await bos.locator('td:has-text("Login lokal")').count(), 1); await foto(bos, 'a-akun', true);
		await buatkan('Palsu Saja', EMAIL); await bos.waitForSelector('text=sudah dipakai akun lain');
		for (const [p, k, g] of [[ani, 'ani', 'cewek'], [budi, 'budi', 'cowok']]) { await masukLokal(p, k + '@contoh.test', sementara[k]); await p.waitForURL(/\/(sandi|daftar)/); await p.goto(ORIGIN + '/sandi'); await gantiSandi(p, `${k} minum kopi`); await p.waitForURL(/daftar/); await daftar(p, { nomor: `0812345001${k === 'ani' ? '02' : '03'}`, gender: g }); }
		assert.equal((await aksi(ani, '/admin/pengguna?/buat', { nama: 'Coba Coba', email: 'x@contoh.test' })).status(), 404);
	});
	await uji('mode uji coba: host dan ajakan berdua jalan tanpa LinkedIn, lalu bisa dimatikan', async () => {
		assert.notEqual(typeof (await buat(ani)), 'string'); await bos.goto(ORIGIN + '/admin'); await bos.click('text=Nyalakan mode uji coba'); await bos.waitForSelector('text=Mode uji coba menyala');
		const kode = await buat(ani); assert.equal(typeof kode, 'string', JSON.stringify(kode)); assert.equal((await aksi(budi, `/a/${kode}?/gabung`, {})).status(), 200); assert.equal((await sql`select count(*)::int n from participants where status = 'joined'`)[0].n, 2);
		await bos.click('button:text-is("Matikan")'); await bos.waitForSelector('text=Mau uji coba dulu?'); assert.notEqual(typeof (await buat(budi, { mulai: '17:00', selesai: '18:00' })), 'string');
	});
	await uji('ganti sandi butuh sandi lama dan mengeluarkan perangkat lain', async () => {
		const lain = await orang(); await masukLokal(lain, 'ani@contoh.test', 'ani minum kopi'); await lain.waitForURL(ORIGIN + '/'); await ani.goto(ORIGIN + '/akun'); await ani.click('text=Ganti kata sandi'); await gantiSandi(ani, 'ani suka teh tarik', 'salah'); await ani.waitForSelector('text=Kata sandi lama salah');
		await gantiSandi(ani, 'ani suka teh tarik', 'ani minum kopi'); await ani.waitForURL(ORIGIN + '/akun'); await lain.goto(ORIGIN + '/akun'); assert.match(lain.url(), /masuk/);
	});
	await uji('data yang diunduh tidak memuat hash sandi', async () => assert.ok(!(await (await api(ani, '/akun/data')).text()).includes('s1$')));
	await uji('setel ulang dari server mengeluarkan semua sesi dan sandi lama mati', async () => { const s = sandiDari(await buatAkun(EMAIL)); await bos.goto(ORIGIN + '/akun'); assert.match(bos.url(), /masuk/); await masukLokal(bos, EMAIL, BARU); await bos.waitForSelector('text=Email atau kata sandi salah'); await masukLokal(bos, EMAIL, s); await bos.waitForURL(/sandi|\/$/); });
	await uji('login dimatikan: sandi yang benar pun ditolak', async () => { await sql`insert into config_versions (data, note) select jsonb_set(data, '{account,localLogin}', 'false'), 'uji' from config_versions order by id desc limit 1`; await tunggu(async () => { const p = await orang(); await p.goto(ORIGIN + '/masuk'); return !(await p.locator('[name=sandi]').count()); }, 40000); const p = await orang(); assert.equal((await aksi(p, '/masuk?/lokal', { email: 'budi@contoh.test', sandi: 'budi minum kopi' })).status(), 400); });
	await uji('tebakan beruntun dihentikan', async () => { const p = await orang(); let s; for (let i = 0; i < 10; i++) s = await (await aksi(p, '/masuk?/lokal', { email: 'korban@contoh.test', sandi: 'tebak' + i })).status(); assert.equal(s, 429); });
	await uji('tidak ada galat di browser maupun server', async () => { assert.deepEqual([bos, ani, budi].flatMap((p) => p.galat), []); assert.deepEqual(log.split('\n').filter((l) => /error|gagal/i.test(l)), []); });
} catch (e) { skor.gagal++; console.log('BERHENTI:', e.message, '\n', log.slice(-3000)); }
await tutup();
