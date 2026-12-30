import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { getConfig } from './config.ts';
import { code } from './crypto.ts';
import { db, t } from './db/index.ts';
import type { User } from './db/schema.ts';
import { env } from './env.ts';
import { denied, identitiesOf } from './users.ts';

const N = 2 ** 15, turunkan = (s: string, garam: Buffer) => new Promise<Buffer>((ok, no) => scrypt(s.normalize('NFKC'), garam, 32, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export async function hashSandi(s: string) { const g = randomBytes(16); return `s1$${g.toString('base64url')}$${(await turunkan(s, g)).toString('base64url')}`; }
export async function cocok(s: string, hash: string): Promise<boolean> {
	const [v, g, h] = hash.split('$');
	return v === 's1' && timingSafeEqual(await turunkan(s, Buffer.from(g, 'base64url')), Buffer.from(h, 'base64url'));
}
export const MIN_SANDI = 10;
export const adaLokal = async () => (await db.select({ id: t.passwords.userId }).from(t.passwords).limit(1)).length > 0;
const barisSandi = async (userId: string) => (await db.select().from(t.passwords).where(eq(t.passwords.userId, userId)))[0];
export const punyaSandi = async (userId: string) => !!(await barisSandi(userId));

let umpan: Promise<string> | null = null;
/** Jawaban dan lamanya sama saja untuk email yang tidak ada, supaya tidak bisa dipakai menebak siapa yang terdaftar. */
export async function masukLokal(email: string, sandi: string): Promise<User | null> {
	if (!(await getConfig()).account.localLogin) return null;
	const [r] = await db.select({ u: t.users, h: t.passwords.hash }).from(t.users).innerJoin(t.passwords, eq(t.passwords.userId, t.users.id)).where(sql`lower(${t.users.email}) = ${email}`);
	const ok = await cocok(sandi, r?.h ?? (await (umpan ??= hashSandi(code(20)))));
	return ok && r && r.u.status !== 'closed' && !(await denied({ email })) ? r.u : null;
}

/** Buat akun lokal, atau setel ulang kata sandi akun lokal yang sudah ada. `server` berarti dijalankan dari terminal server. */
export async function buatLokal(email: string, nama: string, server = false): Promise<{ ok: true; id: string; sandi: string; baru: boolean } | { ok: false; message: string }> {
	if (await denied({ email })) return { ok: false, message: 'Email ini pernah ditutup dan tidak bisa dipakai lagi.' };
	const owner = server && email === env.ownerEmail, sandi = `${code(5)}-${code(5)}-${code(5)}`, hash = await hashSandi(sandi);
	return db.transaction(async (tx) => {
		const [ada] = await tx.select().from(t.users).where(sql`lower(${t.users.email}) = ${email}`);
		if (ada && !server) {
			const [p] = await tx.select({ id: t.passwords.userId }).from(t.passwords).where(eq(t.passwords.userId, ada.id));
			// Admin tidak boleh memberi kata sandi ke akun Google/LinkedIn orang, atau mengambil alih akun admin lain.
			if (!p || ada.role !== 'user') return { ok: false as const, message: 'Email ini sudah dipakai akun lain.' };
		}
		// Email pemilik ditulis langsung di server, jadi boleh dianggap terverifikasi: kelak login Google-nya tersambung ke akun ini.
		const u = ada ?? (await tx.insert(t.users).values({ fullName: nama, email, emailVerified: owner, role: owner ? 'owner' : 'user' }).returning())[0];
		if (ada && owner && ada.role !== 'owner') await tx.update(t.users).set({ role: 'owner' }).where(eq(t.users.id, ada.id));
		await tx.insert(t.passwords).values({ userId: u.id, hash }).onConflictDoUpdate({ target: t.passwords.userId, set: { hash, mustChange: true, updatedAt: new Date() } });
		await tx.delete(t.sessions).where(eq(t.sessions.userId, u.id));
		return { ok: true as const, id: u.id, sandi, baru: !ada };
	});
}
/** Ganti kata sandi sendiri. Perangkat lain langsung keluar. */
export async function gantiSandi(u: User, sesi: string, lama: string, baru: string): Promise<string | null> {
	const p = await barisSandi(u.id);
	if (!p) return 'Akunmu tidak memakai kata sandi.';
	if (!p.mustChange && !(await cocok(lama, p.hash))) return 'Kata sandi lama salah.';
	if (baru.length < MIN_SANDI) return `Kata sandi baru minimal ${MIN_SANDI} huruf.`;
	if (baru.toLowerCase() === u.email || new Set(baru).size < 5) return 'Kata sandi ini terlalu mudah ditebak.';
	if (await cocok(baru, p.hash)) return 'Pakai kata sandi yang berbeda dari sebelumnya.';
	await db.update(t.passwords).set({ hash: await hashSandi(baru), mustChange: false, updatedAt: new Date() }).where(eq(t.passwords.userId, u.id));
	await db.delete(t.sessions).where(and(eq(t.sessions.userId, u.id), ne(t.sessions.id, sesi)));
	return null;
}
/** Login lokal baru boleh dimatikan oleh admin yang punya cara masuk lain. */
export const bolehMatikanLokal = async (userId: string) => (await identitiesOf(userId)).length > 0;
