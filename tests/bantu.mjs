// Alat bantu uji ujung ke ujung: menjalankan aplikasi hasil build pada database uji.
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PgBoss } from 'pg-boss';
import postgres from 'postgres';
import { chromium } from 'playwright';

// Tiap berkas uji memakai database dan port sendiri (SLOT 0, 1, ...) supaya bisa berjalan bersamaan.
const SLOT = Number(process.env.E2E_SLOT ?? 0), OIDC = 9199 + SLOT * 10, LUAR = 9198 + SLOT * 10;
export const DB = (process.env.TEST_DATABASE_URL ?? 'postgres://ngubar:ngubar@localhost:5432/ngubar_test') + (SLOT ? SLOT + 1 : '');
if (!/test/.test(new URL(DB).pathname)) throw new Error('Uji ini mengosongkan database. Nama database harus mengandung "test".');
export const PORT = 3111 + SLOT * 10, ORIGIN = `http://localhost:${PORT}`, KEY = 'kunci-uji-'.repeat(5);
export const ENV = { ...process.env, NODE_ENV: 'production', DATABASE_URL: DB, APP_KEY: KEY, ORIGIN, PORT: String(PORT), HOST: '127.0.0.1', OWNER_EMAIL: 'pemilik@contoh.test', DATA_DIR: mkdtempSync(join(tmpdir(), 'ngubar-')), OIDC_MOCK_BASE: process.env.E2E_TANPA_OIDC ? '' : `http://localhost:${OIDC}`, BODY_SIZE_LIMIT: '9M', MAILKETING_URL: `http://localhost:${LUAR}/mailketing`, R2_ENDPOINT: `http://localhost:${LUAR}/r2` };
const procs = [];
/** Mailketing dan R2 tiruan. */
export const surat = [], ember = new Map(), mailketing = { status: 200, dicoba: 0 };
const tiruan = createServer(async (req, res) => {
	const b = []; for await (const c of req) b.push(c);
	if (req.url.startsWith('/mailketing/')) {
		if (req.headers['x-api-token'] !== 'token-rahasia-123') { res.statusCode = 401; return res.end('{"success":false,"message":"Invalid token"}'); }
		if (req.url.endsWith('/credits')) return res.end('{"success":true,"data":{"credits":1500},"message":"OK"}');
		if (req.url.endsWith('/senders')) return res.end('{"success":true,"data":{"senders":[{"email":"halo@ngubar.test"}]},"message":"OK"}');
		mailketing.dicoba++;
		if (mailketing.status !== 200) { res.statusCode = mailketing.status; return res.end('{"success":false,"data":null,"message":"Insufficient credits"}'); }
		const s = JSON.parse(Buffer.concat(b)); s.id = `api.${surat.push(s)}@ngubar.test`; return res.end(JSON.stringify({ success: true, data: { message_id: `<${s.id}>` }, message: 'Email queued successfully' }));
	}
	if (!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256')) { res.statusCode = 403; return res.end(); }
	if (req.method === 'PUT') { ember.set(req.url, Buffer.concat(b)); return res.end(); }
	if (req.method === 'DELETE') { ember.delete(req.url); res.statusCode = 204; return res.end(); }
	const v = ember.get(req.url); if (!v) res.statusCode = 404; res.end(v);
});
export let log = '';
export const run = (cmd, args, env) => new Promise((ok, no) => { const p = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('exit', (c) => (c ? no(new Error(o)) : ok(o))); });
export async function mulai() {
	await new Promise((r) => tiruan.listen(LUAR, r));
	const s = postgres(DB, { max: 1, onnotice: () => {} });
	await s`drop schema if exists drizzle cascade`; await s`drop schema if exists pgboss cascade`;
	for (const r of await s`select tablename from pg_tables where schemaname = 'public' and tableowner = current_user`) await s.unsafe(`drop table if exists "${r.tablename}" cascade`);
	await s.end();
	await run('node', ['scripts/migrate.mjs'], ENV); await run('node', ['scripts/impor-kafe.mjs', '--kota=Jakarta Selatan,Jakarta Pusat,Kota Bandung,Denpasar,Makassar'], ENV);
	for (const [a, e] of [['scripts/oidc-tiruan.mjs', { ...process.env, OIDC_PORT: String(OIDC) }], ['server.js', ENV]]) { const p = spawn('node', [a], { env: e, stdio: ['ignore', 'pipe', 'pipe'] }); for (const o of [p.stdout, p.stderr]) o.on('data', (d) => (log += d)); procs.push(p); }
	for (let i = 0; i < 80; i++) { try { if ((await fetch(ORIGIN + '/sehat')).ok) return; } catch { /* belum siap */ } await new Promise((r) => setTimeout(r, 150)); }
	throw new Error('Server tidak menyala:\n' + log);
}
export const selesai = () => { tiruan.close(); procs.forEach((p) => p.kill('SIGTERM')); };
export const sql = postgres(DB, { max: 2, onnotice: () => {} });

export const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const STYLE = { version: 8, sources: { j: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } }, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eee' } }] };
export async function orang(opt = {}) {
	const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta', serviceWorkers: 'block', deviceScaleFactor: FOTO ? 2 : 1, ...opt });
	await c.route('https://tiles.openfreemap.org/**', (r) => r.fulfill({ json: STYLE }));
	const p = await c.newPage(); p.setDefaultTimeout(5000); p.galat = [];
	p.on('pageerror', (e) => p.galat.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) p.galat.push(m.text()); });
	return p;
}
export async function masuk(p, prov, nama, email, next = '') {
	await p.goto(`${ORIGIN}/auth/${prov}${next ? `?next=${encodeURIComponent(next)}` : ''}`);
	await p.fill('[name=name]', nama); await p.fill('[name=email]', email); await p.click('button');
	await p.waitForURL((u) => u.origin === ORIGIN);
}
export async function daftar(p, { lahir = '1998-03-14', nomor, gender = 'cowok', nama, linkedin = 'uji-' + nomor.slice(-7), bio = 'Suka kopi susu dan film.' } = {}) {
	if (nama) await p.fill('[name=nama]', nama);
	await p.fill('[name=bio]', bio);
	await p.fill('[name=linkedin]', linkedin); await p.fill('[name=lahir]', lahir); await p.fill('[name=nomor]', nomor); await p.locator(`input[name=gender][value=${gender}]`).check({ force: true }); await p.check('[name=setuju]');
	await p.click('text=Mulai ngubar'); await p.waitForURL((u) => u.pathname !== '/daftar');
}
export const besok = () => new Date(Date.now() + 7 * 36e5 + 864e5).toISOString().slice(0, 10);

/** Jalankan tugas per menit sekarang juga, lewat antrean yang sama dengan jadwalnya. */
export async function detik() {
	const b = new PgBoss({ connectionString: DB, supervise: false, schedule: false, migrate: false });
	await b.start(); await b.send('menit'); await b.stop({ graceful: false });
}

const FOTO = process.env.E2E_FOTO; if (FOTO) mkdirSync(FOTO, { recursive: true });
export const foto = async (p, n, full = false) => { if (FOTO) { await p.waitForTimeout(500); await p.screenshot({ path: `${FOTO}/${n}.png`, fullPage: full }); } };
export const skor = { lulus: 0, gagal: 0 };
export const uji = async (nama, f) => { try { await f(); skor.lulus++; console.log('  ✓', nama); } catch (e) { skor.gagal++; console.log('  ✗', nama, '\n     ', String(e.message).split('\n').slice(0, 6).join('\n      ')); } };
export const api = (p, path, o = {}) => p.request.fetch(ORIGIN + path, { headers: { origin: ORIGIN, ...(o.headers ?? {}) }, maxRedirects: 0, ...o, ...(o.headers ? { headers: { origin: ORIGIN, ...o.headers } } : {}) });
export const aksi = (p, path, form) => api(p, path, { method: 'POST', multipart: Object.keys(form).length ? form : { _: '1' }, headers: { accept: 'application/json', 'x-sveltekit-action': 'true' } });
export const id = async (email) => (await sql`select id from users where email = ${email}`)[0]?.id;
export const totp = (s, d = 0) => { let b = ''; for (const c of s) b += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'); const k = Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2))), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + d)); const h = createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
export const tunggu = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('Terlalu lama menunggu: ' + f); await new Promise((r) => setTimeout(r, 200)); } };
let nomor = 0;
/** Akun lengkap: masuk dengan Google, isi data dan username LinkedIn. */
export async function akun(nama, email, o = {}) {
	const p = await orang(o.ctx);
	await masuk(p, 'google', nama, email);
	await daftar(p, { nomor: `08120000${String(1000 + nomor++)}`, gender: o.gender ?? 'cowok', ...(o.linkedin ? { linkedin: o.linkedin } : {}) });
	return p;
}
export async function buat(p, o = {}) {
	const kafe = (await (await api(p, '/api/kafe?q=' + encodeURIComponent(o.q ?? 'kenangan tebet'))).json()).kafe[0].id;
	const r = await (await aksi(p, '/buat', { kafe, kategori: 'ngopi', tanggal: o.tanggal ?? besok(), mulai: o.mulai ?? '14:00', selesai: o.selesai ?? '15:00', audience: o.audience ?? 'bebas', guests: String(o.guests ?? 1), tag: 'santai', description: o.description ?? 'Temenin ngopi santai.', ...(o.setujui ? { setujui: 'on' } : {}), ...(o.ulang ? { ulang: 'on' } : {}) })).json();
	return r.type === 'redirect' ? r.location.split('/')[2] : r;
}
export const pesan = async (r) => { const j = await r.json(); return j.type === 'failure' ? (JSON.parse(j.data).find((x) => typeof x === 'string' && x.length > 12) ?? j.data) : j.type; };
export const lewat = (code) => sql`update invitations set starts_at = now() - interval '3 hours', ends_at = now() - interval '2 hours' where code = ${code}`;

export const lapor = (p, uid, kategori, kode) => api(p, '/api/lapor', { method: 'POST', data: { userId: uid, kategori, detail: 'uji', kode } });
/** Cetak hasil, matikan semua, lalu keluar. */
export async function tutup() {
	console.log(`\n${skor.lulus} lulus, ${skor.gagal} gagal`);
	selesai(); await sql.end(); await browser.close(); process.exit(skor.gagal ? 1 : 0);
}
