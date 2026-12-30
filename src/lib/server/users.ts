import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { inisial, namaPublik } from '../shared/names.ts';
import { umur } from '../shared/time.ts';
import { hmac } from './crypto.ts';
import { db, t, type Db } from './db/index.ts';
import type { Provider, User } from './db/schema.ts';
import { env } from './env.ts';
import type { Claims } from './oidc.ts';

export type PublicUser = {
	id: string; nama: string; inisial: string; umur: number; bio: string; city: string; avatar: string | null;
	linkedin: 'dicek' | 'tunggu' | null; sejak: Date;
};
export const avatarUrl = (key: string | null) => (key ? `/foto/${key}` : null);
export const adaLinkedin = (u: User) => !!u.linkedin && u.linkedinCek !== 'ditolak';

/** Satu-satunya bentuk data orang lain yang boleh sampai ke browser. Tanpa email, nomor HP, tanggal lahir, atau nama lengkap. */
export function toPublic(u: User): PublicUser {
	return {
		id: u.id, nama: namaPublik(u.fullName), inisial: inisial(u.fullName), umur: umur(u.birthDate), bio: u.bio, city: u.city,
		avatar: avatarUrl(u.avatarKey), linkedin: !adaLinkedin(u) ? null : u.linkedinCek === 'disetujui' ? 'dicek' : 'tunggu', sejak: u.createdAt
	};
}
export async function publicUsers(ids: string[]): Promise<Map<string, PublicUser>> {
	const uniq = [...new Set(ids)];
	if (!uniq.length) return new Map();
	const us = await db.select().from(t.users).where(inArray(t.users.id, uniq));
	return new Map(us.map((u) => [u.id, toPublic(u)]));
}

export const identitiesOf = (userId: string) => db.select().from(t.identities).where(and(eq(t.identities.userId, userId), eq(t.identities.provider, 'google')));

/** Alasan LinkedIn menahan orang ini membuat ajakan atau bergabung, atau null. Yang masih menunggu dicek tetap boleh, kecuali sudah berkali-kali ditolak. */
export function halanganLinkedin(u: User, c: Config['account']): { message: string; isi: boolean } | null {
	if (!c.requireLinkedin) return null;
	if (!u.linkedin) return { message: 'Isi username LinkedIn-mu dulu.', isi: true };
	if (u.linkedinCek === 'ditolak') return { message: `LinkedIn-mu perlu diperbaiki. ${u.linkedinAlasan ?? ''}`.trim(), isi: true };
	if (u.linkedinCek === 'tunggu' && u.linkedinTolak >= c.linkedinRejects) return { message: 'LinkedIn-mu sedang dicek ulang. Kamu bisa lanjut setelah disetujui admin.', isi: false };
	return null;
}

const denyKey = (kind: 'email' | 'phone' | 'sub', v: string) => hmac(`${kind}:${v.toLowerCase()}`);
export async function deny(u: { email: string | null; phone: string | null }, subs: string[], reason: string, until: Date | null, d: Db = db) {
	const rows = [
		...(u.email ? [denyKey('email', u.email)] : []), ...(u.phone ? [denyKey('phone', u.phone)] : []), ...subs.map((s) => denyKey('sub', s))
	].map((hash) => ({ hash, reason, until }));
	if (rows.length) await d.insert(t.denylist).values(rows).onConflictDoUpdate({ target: t.denylist.hash, set: { reason, until } });
}
export async function undeny(u: { email: string | null; phone: string | null }, subs: string[], d: Db = db) {
	const h = [...(u.email ? [denyKey('email', u.email)] : []), ...(u.phone ? [denyKey('phone', u.phone)] : []), ...subs.map((s) => denyKey('sub', s))];
	if (h.length) await d.delete(t.denylist).where(inArray(t.denylist.hash, h));
}
export async function denied(v: { email?: string | null; phone?: string | null; sub?: string | null }): Promise<string | null> {
	const h = (['email', 'phone', 'sub'] as const).flatMap((k) => (v[k] ? [denyKey(k, v[k]!)] : []));
	if (!h.length) return null;
	const [r] = await db.select().from(t.denylist)
		.where(and(inArray(t.denylist.hash, h), or(isNull(t.denylist.until), gt(t.denylist.until, new Date()))));
	return r?.reason ?? null;
}

export type LoginResult = { ok: true; user: User; created: boolean } | { ok: false; error: 'ditolak' | 'dipakai' | 'sudah-ada' | 'tutup' };
/** Masuk atau menautkan akun. `current` terisi bila pengguna sudah masuk dan sedang menautkan akun kedua. */
export async function loginWith(p: Provider, c: Claims, current: User | null, open: boolean): Promise<LoginResult> {
	const sub = `${p}:${c.subject}`;
	if (await denied({ email: c.emailVerified ? c.email : null, sub })) return { ok: false, error: 'ditolak' };
	return db.transaction(async (tx): Promise<LoginResult> => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${c.email ?? sub}))`);
		const [known] = await tx.select().from(t.identities).where(and(eq(t.identities.provider, p), eq(t.identities.subject, c.subject)));
		const fields = { name: c.name, email: c.email, emailVerified: c.emailVerified, picture: c.picture };
		const load = async (id: string) => (await tx.select().from(t.users).where(eq(t.users.id, id)))[0];
		const promote = async (u: User) => {
			if (env.ownerEmail && c.emailVerified && c.email === env.ownerEmail && u.role !== 'owner')
				await tx.update(t.users).set({ role: 'owner' }).where(eq(t.users.id, u.id));
			return load(u.id);
		};
		if (known) {
			if (current && known.userId !== current.id) return { ok: false, error: 'dipakai' };
			await tx.update(t.identities).set(fields).where(eq(t.identities.id, known.id));
			const u = await promote(await load(known.userId));
			return u.status === 'closed' ? { ok: false, error: 'ditolak' } : { ok: true, user: u, created: false };
		}
		let target = current;
		// Email yang sama-sama diverifikasi kedua penyedia berarti orang yang sama.
		if (!target && c.email && c.emailVerified) {
			const [m] = await tx.select().from(t.users).where(and(sql`lower(${t.users.email}) = ${c.email}`, eq(t.users.emailVerified, true)));
			if (m?.status === 'closed') return { ok: false, error: 'ditolak' };
			target = m ?? null;
		}
		if (target) {
			const [dup] = await tx.select().from(t.identities).where(and(eq(t.identities.userId, target.id), eq(t.identities.provider, p)));
			if (dup) return { ok: false, error: 'sudah-ada' };
			await tx.insert(t.identities).values({ userId: target.id, provider: p, subject: c.subject, ...fields });
			return { ok: true, user: await promote(target), created: false };
		}
		const owner = !!env.ownerEmail && c.emailVerified && c.email === env.ownerEmail;
		if (!open && !owner) return { ok: false, error: 'tutup' };
		// Email yang belum terverifikasi dan sudah dipakai orang lain tidak boleh mengambil alih akunnya.
		const taken = c.email ? (await tx.select({ id: t.users.id }).from(t.users).where(sql`lower(${t.users.email}) = ${c.email}`)).length > 0 : false;
		const [u] = await tx.insert(t.users).values({ fullName: c.name, email: taken ? null : c.email, emailVerified: !taken && c.emailVerified, role: owner ? 'owner' : 'user' }).returning();
		await tx.insert(t.identities).values({ userId: u.id, provider: p, subject: c.subject, ...fields });
		return { ok: true, user: u, created: true };
	});
}

/** Apakah akun sedang boleh membuat ajakan, bergabung, dan mengirim pesan? */
export function activeNow(u: User): { ok: true } | { ok: false; message: string } {
	if (u.status === 'suspended') return { ok: false, message: 'Akunmu sedang ditangguhkan sambil ditinjau admin.' };
	if (u.status === 'restricted' && u.restrictedUntil && u.restrictedUntil > new Date())
		return { ok: false, message: `Akunmu dibatasi sampai ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(u.restrictedUntil)}.` };
	if (u.hidden) return { ok: false, message: 'Akunmu disembunyikan sementara sambil ditinjau admin.' };
	return { ok: true };
}
/** Id orang yang saling blokir dengan pengguna ini. */
export async function blockedIds(userId: string, d: Db = db): Promise<Set<string>> {
	const r = await d.select().from(t.blocks).where(or(eq(t.blocks.blockerId, userId), eq(t.blocks.blockedId, userId)));
	return new Set(r.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId)));
}
