// Alat bantu uji ujung ke ujung: menjalankan aplikasi hasil build pada database uji.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PgBoss } from 'pg-boss';
import postgres from 'postgres';
import { chromium } from 'playwright';

export const DB = process.env.TEST_DATABASE_URL ?? 'postgres://ngubar:ngubar@localhost:5432/ngubar_test';
if (!/test/.test(new URL(DB).pathname)) throw new Error('Uji ini mengosongkan database. Nama database harus mengandung "test".');
export const PORT = 3111, ORIGIN = `http://localhost:${PORT}`, KEY = 'kunci-uji-'.repeat(5);
export const ENV = { ...process.env, NODE_ENV: 'production', DATABASE_URL: DB, APP_KEY: KEY, ORIGIN, PORT: String(PORT), HOST: '127.0.0.1', OWNER_EMAIL: 'pemilik@contoh.test', DATA_DIR: mkdtempSync(join(tmpdir(), 'ngubar-')), OIDC_MOCK_BASE: 'http://localhost:9199', BODY_SIZE_LIMIT: '9M', MAILKETING_URL: 'http://localhost:9198/mailketing', R2_ENDPOINT: 'http://localhost:9198/r2' };
const procs = [];
/** Mailketing dan R2 tiruan. */
export const surat = [], ember = new Map();
const tiruan = createServer(async (req, res) => {
	const b = []; for await (const c of req) b.push(c);
	if (req.url.startsWith('/mailketing/')) {
		if (req.headers['x-api-token'] !== 'token-rahasia-123') { res.statusCode = 401; return res.end('{"success":false,"message":"Invalid token"}'); }
		if (req.url.endsWith('/credits')) return res.end('{"success":true,"data":{"credits":1500},"message":"OK"}');
		surat.push(JSON.parse(Buffer.concat(b))); return res.end('{"success":true,"message":"Queued"}');
	}
	if (!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256')) { res.statusCode = 403; return res.end(); }
	if (req.method === 'PUT') { ember.set(req.url, Buffer.concat(b)); return res.end(); }
	if (req.method === 'DELETE') { ember.delete(req.url); res.statusCode = 204; return res.end(); }
	const v = ember.get(req.url); if (!v) res.statusCode = 404; res.end(v);
});
export let log = '';
const run = (cmd, args, env) => new Promise((ok, no) => { const p = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('exit', (c) => (c ? no(new Error(o)) : ok(o))); });
export async function mulai() {
	await new Promise((r) => tiruan.listen(9198, r));
	const s = postgres(DB, { max: 1, onnotice: () => {} });
	await s`drop schema if exists drizzle cascade`; await s`drop schema if exists pgboss cascade`;
	for (const r of await s`select tablename from pg_tables where schemaname = 'public' and tableowner = current_user`) await s.unsafe(`drop table if exists "${r.tablename}" cascade`);
	await s.end();
	await run('node', ['scripts/migrate.mjs'], ENV); await run('node', ['scripts/impor-kafe.mjs'], ENV);
	for (const [a, e] of [['scripts/oidc-tiruan.mjs', { ...process.env, OIDC_PORT: '9199' }], ['server.js', ENV]]) { const p = spawn('node', [a], { env: e, stdio: ['ignore', 'pipe', 'pipe'] }); for (const o of [p.stdout, p.stderr]) o.on('data', (d) => (log += d)); procs.push(p); }
	for (let i = 0; i < 80; i++) { try { if ((await fetch(ORIGIN + '/sehat')).ok) return; } catch { /* belum siap */ } await new Promise((r) => setTimeout(r, 150)); }
	throw new Error('Server tidak menyala:\n' + log);
}
export const selesai = () => { tiruan.close(); procs.forEach((p) => p.kill('SIGTERM')); };
export const sql = postgres(DB, { max: 2, onnotice: () => {} });

export const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const STYLE = { version: 8, sources: { j: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } }, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eee' } }] };
export async function orang(opt = {}) {
	const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta', serviceWorkers: 'block', ...opt });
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
export async function daftar(p, { lahir = '1998-03-14', nomor, gender = 'cowok', nama } = {}) {
	if (nama) await p.fill('[name=nama]', nama);
	await p.fill('[name=lahir]', lahir); await p.fill('[name=nomor]', nomor); await p.locator(`input[name=gender][value=${gender}]`).check({ force: true }); await p.check('[name=setuju]');
	await p.click('text=Mulai ngubar'); await p.waitForURL((u) => u.pathname !== '/daftar');
}
export const besok = () => new Date(Date.now() + 7 * 36e5 + 864e5).toISOString().slice(0, 10);

/** Jalankan tugas per menit sekarang juga, lewat antrean yang sama dengan jadwalnya. */
export async function detik() {
	const b = new PgBoss({ connectionString: DB, supervise: false, schedule: false, migrate: false });
	await b.start(); await b.send('menit'); await b.stop({ graceful: false });
}
