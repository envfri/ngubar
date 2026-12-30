import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { inisial, namaPublik, semuaCocok } from '../shared/names.ts';
import { umur } from '../shared/time.ts';
import { hmac } from './crypto.ts';
import { db, t, type Db } from './db/index.ts';
import type { Identity, NameMatch, Provider, User } from './db/schema.ts';
import { env } from './env.ts';
import type { Claims } from './oidc.ts';

export type PublicUser = {
	id: string; nama: string; inisial: string; umur: number; bio: string; city: string; avatar: string | null;
	linkedin: boolean; namaCocok: boolean; sejak: Date;
};
export const avatarUrl = (key: string | null) => (key ? `/foto/${key}` : null);
export const matchOk = (m: NameMatch) => m === 'matched' || m === 'approved';

/** Satu-satunya bentuk data orang lain yang boleh sampai ke browser. Tanpa email, nomor HP, tanggal lahir, atau nama lengkap. */
export function toPublic(u: User, providers: Provider[]): PublicUser {
	return {
		id: u.id, nama: namaPublik(u.fullName), inisial: inisial(u.fullName), umur: umur(u.birthDate), bio: u.bio, city: u.city,
		avatar: avatarUrl(u.avatarKey), linkedin: providers.includes('linkedin'), namaCocok: matchOk(u.nameMatch), sejak: u.createdAt
	};
}
export async function publicUsers(ids: string[]): Promise<Map<string, PublicUser>> {
	const uniq = [...new Set(ids)];
	if (!uniq.length) return new Map();
	const [us, ids2] = await Promise.all([
		db.select().from(t.users).where(inArray(t.users.id, uniq)),
		db.select({ userId: t.identities.userId, provider: t.identities.provider }).from(t.identities).where(inArray(t.identities.userId, uniq))
	]);
	return new Map(us.map((u) => [u.id, toPublic(u, ids2.filter((i) => i.userId === u.id).map((i) => i.provider))]));
}

export const identitiesOf = (userId: string) => db.select().from(t.identities).where(eq(t.identities.userId, userId));

export type Trust = { linkedin: boolean; google: boolean; match: NameMatch; canHost: boolean; canDuo: boolean; why: string | null };
export function trustOf(u: User, ids: Pick<Identity, 'provider'>[], c: Config['account']): Trust {
	const linkedin = ids.some((i) => i.provider === 'linkedin'), google = ids.some((i) => i.provider === 'google');
	const nameOk = !c.namesMustMatch || (linkedin && google && matchOk(u.nameMatch));
	const why = c.hostRequiresLinkedin && !linkedin ? 'linkedin' : c.namesMustMatch && !google ? 'google' : c.namesMustMatch && !linkedin ? 'linkedin' : !nameOk ? 'nama' : null;
	const canHost = why === null;
	const trusted = linkedin && nameOk;
	return { linkedin, google, match: u.nameMatch, canHost, canDuo: !c.duoRequiresTrusted || trusted, why: canHost && trusted ? null : (why ?? 'linkedin') };
}

/** Hitung ulang kecocokan nama. Keputusan admin tidak ditimpa kecuali ada nama yang berubah. */
export async function refreshNameMatch(userId: string, d: Db = db, changed = true): Promise<NameMatch> {
	const [u] = await d.select().from(t.users).where(eq(t.users.id, userId));
	if (!changed && (u.nameMatch === 'approved' || u.nameMatch === 'rejected')) return u.nameMatch;
	const ids = await d.select().from(t.identities).where(eq(t.identities.userId, userId));
	const two = ids.some((i) => i.provider === 'google') && ids.some((i) => i.provider === 'linkedin');
	const m: NameMatch = !two ? 'pending' : semuaCocok([u.fullName, ...ids.map((i) => i.name)]) ? 'matched' : 'mismatch';
	if (m !== u.nameMatch) await d.update(t.users).set({ nameMatch: m }).where(eq(t.users.id, userId));
	return m;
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
			await refreshNameMatch(known.userId, tx, known.name !== c.name);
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
			await refreshNameMatch(target.id, tx);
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
