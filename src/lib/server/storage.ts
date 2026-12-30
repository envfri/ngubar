import { AwsClient } from 'aws4fetch';
import { and, eq, lt } from 'drizzle-orm';
import { mkdir, readFile, rename, rm, statfs, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { getConfig, secret } from './config.ts';
import { token } from './crypto.ts';
import { db, t } from './db/index.ts';
import { env } from './env.ts';

const ROOT = join(env.dataDir, 'berkas');
const KEY = /^(avatar|chat|tempat)-[A-Za-z0-9_-]{20,40}\.webp$/;
const pathOf = (key: string) => {
	if (!KEY.test(key)) throw new Error('Kunci berkas tidak valid');
	return join(ROOT, key.split('-')[0], key.slice(-7, -5), key);
};
const local = {
	async put(key: string, b: Buffer) {
		const p = pathOf(key);
		await mkdir(dirname(p), { recursive: true });
		await writeFile(p + '.tmp', b, { mode: 0o640 });
		await rename(p + '.tmp', p);
	},
	get: (key: string) => readFile(pathOf(key)),
	del: (key: string) => rm(pathOf(key), { force: true })
};

async function r2Client() {
	const [acc, bucket, id, sec] = await Promise.all([secret('R2_ACCOUNT_ID'), secret('R2_BUCKET'), secret('R2_ACCESS_KEY_ID'), secret('R2_SECRET_ACCESS_KEY')]);
	if (!acc || !bucket || !id || !sec) return null;
	const c = new AwsClient({ accessKeyId: id, secretAccessKey: sec, service: 's3', region: 'auto', retries: 2 });
	const base = process.env.R2_ENDPOINT || `https://${acc}.r2.cloudflarestorage.com`;
	return async (method: string, key: string, body?: Buffer) => {
		const r = await c.fetch(`${base}/${bucket}/${key}`, { method, body: body ? new Uint8Array(body) : undefined, headers: body ? { 'content-type': 'image/webp' } : {}, signal: AbortSignal.timeout(20000) });
		if (!r.ok && !(method === 'DELETE' && r.status === 404)) throw new Error(`R2 ${method} ${r.status}`);
		return r;
	};
}

export const r2Raw = r2Client;
export const r2Ready = async () => !!(await r2Client());
/** Uji tulis, baca, dan hapus sungguhan sebelum admin boleh beralih ke R2. */
export async function testR2(): Promise<{ ok: boolean; detail: string }> {
	const r2 = await r2Client();
	if (!r2) return { ok: false, detail: 'Kredensial R2 belum lengkap.' };
	const key = `uji-${token(8)}`;
	try {
		await r2('PUT', key, Buffer.from('ngubar'));
		const back = await (await r2('GET', key)).text();
		await r2('DELETE', key);
		return back === 'ngubar' ? { ok: true, detail: 'Tulis, baca, dan hapus berhasil.' } : { ok: false, detail: 'Isi yang dibaca tidak sama.' };
	} catch (e) { return { ok: false, detail: `Uji gagal: ${(e as Error).message}` }; }
}

export class ImageError extends Error {}
/** Rapikan foto: putar sesuai EXIF, kecilkan, buang metadata (termasuk lokasi GPS), simpan sebagai WebP. */
export async function saveImage(kind: 'avatar' | 'chat' | 'tempat', input: Buffer, ownerId: string, invitationId: string | null = null): Promise<string> {
	if (input.length > 8 * 1024 * 1024) throw new ImageError('Foto terlalu besar, maksimal 8 MB.');
	let out: Buffer;
	try {
		const img = sharp(input, { limitInputPixels: 50e6, failOn: 'error' });
		const meta = await img.metadata();
		if (!['jpeg', 'png', 'webp', 'heif', 'gif'].includes(meta.format ?? '')) throw new Error('format');
		const r = img.rotate();
		out = await (kind === 'avatar' ? r.resize(320, 320, { fit: 'cover', position: 'attention' }) : r.resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })).webp({ quality: 78 }).toBuffer();
	} catch { throw new ImageError('Berkas ini bukan foto yang bisa dibaca. Pakai JPG, PNG, atau WebP.'); }
	const key = `${kind}-${token(18)}.webp`;
	let driver: 'local' | 'r2' = 'local';
	if ((await getConfig()).storage.driver === 'r2') {
		const r2 = await r2Client();
		try { if (r2) { await r2('PUT', key, out); driver = 'r2'; } }
		catch (e) { console.error('R2 gagal, memakai disk server:', (e as Error).message); }
	}
	if (driver === 'local') await local.put(key, out);
	await db.insert(t.files).values({ key, kind, driver, ownerId, invitationId, contentType: 'image/webp', bytes: out.length });
	return key;
}

export async function readFileBy(f: typeof t.files.$inferSelect): Promise<Buffer> {
	if (f.driver === 'local') return local.get(f.key);
	const r2 = await r2Client();
	if (!r2) throw new Error('R2 tidak terhubung');
	return Buffer.from(await (await r2('GET', f.key)).arrayBuffer());
}
export async function deleteFile(key: string) {
	const [f] = await db.select().from(t.files).where(eq(t.files.key, key));
	if (!f) return;
	if (f.driver === 'local') await local.del(key);
	else { const r2 = await r2Client(); if (!r2) throw new Error('R2 tidak terhubung'); await r2('DELETE', key); }
	await db.delete(t.files).where(eq(t.files.key, key));
}
export async function purgePhotos(days: number) {
	const old = await db.select({ key: t.files.key }).from(t.files).where(and(eq(t.files.kind, 'chat'), lt(t.files.createdAt, new Date(Date.now() - days * 864e5)))).limit(200);
	for (const f of old) {
		try {
			await deleteFile(f.key);
			await db.update(t.messages).set({ fileKey: null }).where(eq(t.messages.fileKey, f.key));
		} catch (e) { console.error('Hapus foto gagal:', (e as Error).message); }
	}
	return old.length;
}
/** Pindahkan berkas lama ke R2 sedikit demi sedikit setelah R2 aktif. */
export async function migrateToR2(batch = 25) {
	if ((await getConfig()).storage.driver !== 'r2') return 0;
	const r2 = await r2Client();
	if (!r2) return 0;
	const rows = await db.select().from(t.files).where(eq(t.files.driver, 'local')).limit(batch);
	let n = 0;
	for (const f of rows) {
		try {
			await r2('PUT', f.key, await local.get(f.key));
			await db.update(t.files).set({ driver: 'r2' }).where(eq(t.files.key, f.key));
			await local.del(f.key);
			n++;
		} catch (e) { console.error('Pindah ke R2 gagal:', (e as Error).message); break; }
	}
	return n;
}
export async function diskInfo() {
	await mkdir(ROOT, { recursive: true });
	const s = await statfs(ROOT);
	return { free: s.bavail * s.bsize, total: s.blocks * s.bsize };
}
