import { and, asc, count, desc, eq, gt, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { cekAjakan, jarakKm, limitsFor, type DraftAjakan } from '../shared/rules.ts';
import { hariRelatif, jam, rentang, umur } from '../shared/time.ts';
import { getConfig } from './config.ts';
import { code } from './crypto.ts';
import { db, t, type Db } from './db/index.ts';
import type { Category, Invitation, Place, User } from './db/schema.ts';
import { notify } from './notify.ts';
import { placePhotos } from './places.ts';
import { activeNow, blockedIds, identitiesOf, publicUsers, trustOf, type PublicUser } from './users.ts';
import { addSystem } from './chat.ts';

export type Fail = { ok: false; message: string; errors?: Record<string, string>; fix?: 'tautkan' };
const no = (message: string, x: Partial<Fail> = {}): Fail => ({ ok: false, message, ...x });
export const waktu = (i: { startsAt: Date; endsAt: Date }) => `${hariRelatif(i.startsAt)} ${rentang(i.startsAt, i.endsAt)}`;

export type Kartu = {
	code: string; startsAt: Date; endsAt: Date; audience: Invitation['audience']; guests: number; left: number; description: string; tag: string;
	category: string; needsApproval: boolean; status: Invitation['status'];
	place: { id: string; name: string; address: string; area: string; city: string; lat: number; lng: number; partner: boolean; foto: string[] };
	host: PublicUser;
	/** Hanya gender host yang dibagikan, tidak pernah gender peserta lain. */
	hostGender: 'cewek' | 'cowok' | null;
};
type Row = { i: Invitation; p: Place; joined: number };
// Tempat yang sedang ditawarkan ke daftar tunggu ikut dihitung terisi sampai tawarannya lewat.
const joinedCount = sql<number>`(select count(*)::int from participants x where x.invitation_id = ${t.invitations.id} and not x.is_host and (x.status = 'joined' or (x.status = 'waiting' and x.offered_until > now())))`;
type P = typeof t.participants.$inferSelect;
const terisi = (ps: P[], kecuali?: string) => ps.filter((p) => !p.isHost && p.userId !== kecuali && (p.status === 'joined' || (p.status === 'waiting' && p.offeredUntil !== null && p.offeredUntil > new Date()))).length;

async function toCards(rows: Row[]): Promise<Kartu[]> {
	const ids = [...new Set(rows.map((r) => r.i.hostId))];
	const [hosts, foto] = await Promise.all([publicUsers(ids), placePhotos(rows.map((r) => r.p.id))]);
	const genders = new Map(ids.length ? (await db.select({ id: t.users.id, g: t.users.gender }).from(t.users).where(inArray(t.users.id, ids))).map((u) => [u.id, u.g]) : []);
	return rows.map(({ i, p, joined }) => ({
		code: i.code, startsAt: i.startsAt, endsAt: i.endsAt, audience: i.audience, guests: i.guests, left: Math.max(0, i.guests - joined), description: i.description,
		tag: i.tag, category: i.categoryId, needsApproval: i.needsApproval, status: i.status,
		place: { id: p.id, name: p.name, address: p.address, area: p.area, city: p.city, lat: p.lat, lng: p.lng, partner: p.partner, foto: foto.get(p.id) ?? [] },
		host: hosts.get(i.hostId)!, hostGender: genders.get(i.hostId) ?? null
	}));
}

/** Semua ajakan terbuka yang boleh dilihat pengguna ini di peta. Yang penuh ikut tampil selama belum mulai, supaya bisa masuk daftar tunggu. */
export async function openInvitations(viewer: User): Promise<Kartu[]> {
	const hide = await blockedIds(viewer.id);
	const rows = await db.select({ i: t.invitations, p: t.places, joined: joinedCount }).from(t.invitations)
		.innerJoin(t.places, eq(t.places.id, t.invitations.placeId))
		.innerJoin(t.users, eq(t.users.id, t.invitations.hostId))
		.innerJoin(t.categories, eq(t.categories.id, t.invitations.categoryId))
		.where(and(
			eq(t.invitations.status, 'open'), gt(t.invitations.endsAt, new Date()), eq(t.users.hidden, false), inArray(t.users.status, ['active', 'restricted']),
			eq(t.categories.status, 'active'), sql`${t.categories.minAge} <= ${umur(viewer.birthDate)}`, eq(t.places.status, 'active')
		))
		.orderBy(asc(t.invitations.startsAt)).limit(500);
	return (await toCards(rows.filter((r) => !hide.has(r.i.hostId)))).filter((k) => k.left > 0 || k.startsAt > new Date()).sort((a, b) => Number(b.left > 0) - Number(a.left > 0) || +a.startsAt - +b.startsAt);
}

export async function getInvitation(c: string) {
	const [r] = await db.select({ i: t.invitations, p: t.places, joined: joinedCount, k: t.categories }).from(t.invitations)
		.innerJoin(t.places, eq(t.places.id, t.invitations.placeId)).innerJoin(t.categories, eq(t.categories.id, t.invitations.categoryId))
		.where(eq(t.invitations.code, c));
	if (!r) return null;
	const [card] = await toCards([r]);
	return { raw: r.i, place: r.p, category: r.k, card };
}
export const participantsOf = (invitationId: string, d: Db = db) =>
	d.select().from(t.participants).where(eq(t.participants.invitationId, invitationId)).orderBy(desc(t.participants.isHost), asc(t.participants.createdAt));
export const memberIds = async (invitationId: string, d: Db = db) =>
	(await d.select({ id: t.participants.userId }).from(t.participants).where(and(eq(t.participants.invitationId, invitationId), eq(t.participants.status, 'joined')))).map((x) => x.id);

async function insertInvitation(d: Db, v: Omit<typeof t.invitations.$inferInsert, 'code'>) {
	const [i] = await d.insert(t.invitations).values({ ...v, code: code() }).returning();
	await d.insert(t.participants).values({ invitationId: i.id, userId: i.hostId, isHost: true, everJoined: true, status: 'joined', confirmedAt: new Date() });
	return i;
}

export const inOpenCity = (p: { lat: number; lng: number }, c: Config) => c.map.cities.some((k) => jarakKm(p, k) <= k.radiusKm);

export type NewInvitation = DraftAjakan & { placeId: string; categoryId: string; needsApproval: boolean; repeatWeekly: boolean };
export async function createInvitation(host: User, n: NewInvitation, c: Config): Promise<{ ok: true; code: string } | Fail> {
	const act = activeNow(host);
	if (!act.ok) return no(act.message);
	const tr = trustOf(host, await identitiesOf(host.id), c.account);
	if (!tr.canHost) return no(alasanTautan(tr.why), { fix: 'tautkan' });
	const [cat] = await db.select().from(t.categories).where(eq(t.categories.id, n.categoryId));
	if (!cat || cat.status !== 'active') return no('Kategori ini belum dibuka.');
	if (umur(host.birthDate) < cat.minAge) return no(`Kategori ini untuk ${cat.minAge} tahun ke atas.`);
	const errors = cekAjakan(n, limitsFor(c.invite, cat), host.gender);
	const [p] = /^[0-9a-f-]{36}$/.test(n.placeId) ? await db.select().from(t.places).where(eq(t.places.id, n.placeId)) : [];
	if (!p || p.status !== 'active') errors.place = 'Pilih kafe dari daftar.';
	else if (!inOpenCity(p, c)) errors.place = 'Kafe ini di luar kota yang sudah dibuka.';
	if (n.guests === 1 && !tr.canDuo) errors.guests = 'Ajakan berdua hanya untuk akun yang LinkedIn-nya tertaut dan namanya cocok.';
	if (Object.keys(errors).length) return no('Ada isian yang perlu diperbaiki.', { errors });
	return db.transaction(async (tx) => {
		await tx.select({ id: t.users.id }).from(t.users).where(eq(t.users.id, host.id)).for('update');
		const [{ n: active }] = await tx.select({ n: count() }).from(t.invitations)
			.where(and(eq(t.invitations.hostId, host.id), eq(t.invitations.status, 'open'), gt(t.invitations.endsAt, new Date())));
		if (active >= c.invite.maxActivePerHost) return no(`Kamu sudah punya ${active} ajakan aktif. Selesaikan atau batalkan salah satu dulu.`);
		if (await clash(tx, host.id, n.startsAt!, n.endsAt!)) return no('Kamu sudah punya acara ngopi di jam itu.', { errors: { time: 'Bentrok dengan ajakan lain.' } });
		const i = await insertInvitation(tx, {
			hostId: host.id, categoryId: cat.id, placeId: p.id, startsAt: n.startsAt!, endsAt: n.endsAt!, audience: n.audience as Invitation['audience'], guests: n.guests,
			description: n.description.trim(), tag: n.tag, needsApproval: n.needsApproval, repeatWeekly: n.repeatWeekly
		});
		return { ok: true as const, code: i.code };
	});
}
async function clash(d: Db, userId: string, a: Date, b: Date) {
	const r = await d.select({ id: t.invitations.id }).from(t.participants).innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId))
		.where(and(eq(t.participants.userId, userId), eq(t.participants.status, 'joined'), eq(t.invitations.status, 'open'), lt(t.invitations.startsAt, b), gt(t.invitations.endsAt, a))).limit(1);
	return r.length > 0;
}
export const alasanTautan = (why: string | null) =>
	why === 'linkedin' ? 'Hubungkan LinkedIn dulu.' : why === 'google' ? 'Hubungkan Google dulu.' : 'Nama di Google dan LinkedIn belum cocok. Admin sedang meninjaunya.';

/** Alasan pengguna tidak bisa gabung, atau null bila boleh. Dipakai untuk tampilan dan diperiksa ulang saat gabung. */
export function joinBlocker(u: User, i: Invitation, cat: Category, linked: { provider: 'google' | 'linkedin' }[], c: Config): Fail | null {
	const act = activeNow(u);
	if (!act.ok) return no(act.message);
	if (i.status !== 'open' || i.endsAt <= new Date()) return no('Ajakan ini sudah ditutup.');
	if (umur(u.birthDate) < cat.minAge) return no(`Ajakan ini untuk ${cat.minAge} tahun ke atas.`);
	if (i.audience !== 'bebas' && i.audience !== u.gender) return no(`Ajakan ini khusus ${i.audience}.`);
	if (i.guests === 1) {
		const tr = trustOf(u, linked, c.account);
		if (!tr.canDuo) return no(`Ajakan berdua hanya untuk akun yang LinkedIn-nya tertaut dan namanya cocok. ${alasanTautan(tr.why)}`, { fix: 'tautkan' });
	}
	return null;
}

export async function join(u: User, codeStr: string, c: Config): Promise<{ ok: true; status: 'joined' | 'pending' } | Fail> {
	const inv = await getInvitation(codeStr);
	if (!inv) return no('Ajakan tidak ditemukan.');
	if ((await blockedIds(u.id)).has(inv.raw.hostId)) return no('Ajakan tidak ditemukan.');
	const linked = await identitiesOf(u.id);
	const r = await db.transaction(async (tx): Promise<{ ok: true; status: 'joined' | 'pending' } | Fail> => {
		// Kunci baris ajakan supaya dua orang tidak merebut tempat terakhir bersamaan.
		const [i] = await tx.select().from(t.invitations).where(eq(t.invitations.id, inv.raw.id)).for('update');
		if (i.hostId === u.id) return no('Ini ajakanmu sendiri.');
		const b = joinBlocker(u, i, inv.category, linked, c);
		if (b) return b;
		const ps = await participantsOf(i.id, tx), me = ps.find((p) => p.userId === u.id);
		if (me?.status === 'joined' || me?.status === 'pending') return { ok: true, status: me.status };
		if (me?.status === 'rejected' || me?.status === 'removed') return no('Host tidak menerima permintaanmu untuk ajakan ini.');
		if (terisi(ps, u.id) >= i.guests) return no('Yah, tempatnya baru saja penuh.');
		if (await clash(tx, u.id, i.startsAt, i.endsAt)) return no('Kamu sudah punya acara ngopi di jam itu.');
		const status = i.needsApproval ? ('pending' as const) : ('joined' as const);
		await tx.insert(t.participants).values({ invitationId: i.id, userId: u.id, status, everJoined: status === 'joined' })
			.onConflictDoUpdate({ target: [t.participants.invitationId, t.participants.userId], set: { status, confirmedAt: null, arrivedAt: null, offeredUntil: null, ...(status === 'joined' ? { everJoined: true } : {}) } });
		return { ok: true, status };
	});
	if (r.ok) {
		const me = (await publicUsers([u.id])).get(u.id)!;
		if (r.status === 'joined') await addSystem(inv.raw.id, `${me.nama} gabung ajakan ini`);
		await notify([inv.raw.hostId], r.status === 'joined' ? 'gabung' : 'minta', { url: `/a/${codeStr}`, vars: { orang: me.nama, kafe: inv.place.name, waktu: waktu(inv.raw) } });
	}
	return r;
}

export async function decide(host: User, codeStr: string, userId: string, accept: boolean): Promise<{ ok: true } | Fail> {
	const inv = await getInvitation(codeStr);
	if (!inv || inv.raw.hostId !== host.id) return no('Ajakan tidak ditemukan.');
	const r = await db.transaction(async (tx): Promise<{ ok: true } | Fail> => {
		const [i] = await tx.select().from(t.invitations).where(eq(t.invitations.id, inv.raw.id)).for('update');
		if (i.status !== 'open') return no('Ajakan ini sudah ditutup.');
		const ps = await participantsOf(i.id, tx);
		if (ps.find((p) => p.userId === userId)?.status !== 'pending') return no('Permintaan ini sudah tidak berlaku.');
		if (accept) {
			if (terisi(ps) >= i.guests) return no('Tempatnya sudah penuh.');
			if (await clash(tx, userId, i.startsAt, i.endsAt)) return no('Orang ini sudah punya acara lain di jam itu.');
		}
		await tx.update(t.participants).set(accept ? { status: 'joined', everJoined: true } : { status: 'rejected' }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.userId, userId)));
		return { ok: true };
	});
	if (r.ok) {
		const him = (await publicUsers([userId])).get(userId);
		if (accept && him) await addSystem(inv.raw.id, `${him.nama} gabung ajakan ini`);
		await notify([userId], accept ? 'disetujui' : 'ditolak', { url: `/a/${codeStr}`, vars: { kafe: inv.place.name, waktu: waktu(inv.raw) } });
	}
	return r;
}

export async function leave(u: User, codeStr: string): Promise<{ ok: true } | Fail> {
	const inv = await getInvitation(codeStr);
	if (!inv || inv.raw.status !== 'open' || inv.raw.endsAt <= new Date()) return no('Ajakan ini sudah ditutup.');
	const [old] = await db.select().from(t.participants).where(and(eq(t.participants.invitationId, inv.raw.id), eq(t.participants.userId, u.id)));
	if (!old || old.isHost || !['joined', 'pending', 'waiting'].includes(old.status)) return no('Kamu tidak ada di ajakan ini.');
	await db.update(t.participants).set({ status: 'left', offeredUntil: null }).where(and(eq(t.participants.invitationId, inv.raw.id), eq(t.participants.userId, u.id)));
	if (old.status === 'joined') {
		const me = (await publicUsers([u.id])).get(u.id)!;
		await addSystem(inv.raw.id, `${me.nama} batal datang`);
		await notify([inv.raw.hostId], 'keluar', { url: `/a/${codeStr}`, vars: { orang: me.nama, kafe: inv.place.name, waktu: waktu(inv.raw) } });
	}
	await offerNext(inv.raw.id);
	return { ok: true };
}

export async function cancel(inv: Invitation, reason: string, status: 'cancelled' | 'removed' = 'cancelled') {
	const [i] = await db.update(t.invitations).set({ status, statusReason: reason }).where(and(eq(t.invitations.id, inv.id), eq(t.invitations.status, 'open'))).returning();
	if (!i) return false;
	const [p] = await db.select().from(t.places).where(eq(t.places.id, i.placeId));
	const ps = await participantsOf(i.id);
	await addSystem(i.id, status === 'removed' ? 'Ajakan ini dihentikan admin' : 'Host membatalkan ajakan ini');
	const to = ps.filter((x) => ['joined', 'pending', 'waiting'].includes(x.status) && (status === 'removed' || !x.isHost)).map((x) => x.userId);
	await notify(to, 'batal', { url: `/a/${i.code}`, vars: { kafe: p.name, waktu: waktu(i), alasan: reason } });
	return true;
}

export const MAKS_TUNGGU = 10;
/** Masuk daftar tunggu ajakan yang penuh. */
export async function wait(u: User, codeStr: string, c: Config): Promise<{ ok: true } | Fail> {
	const inv = await getInvitation(codeStr);
	if (!inv || (await blockedIds(u.id)).has(inv.raw.hostId)) return no('Ajakan tidak ditemukan.');
	if (!c.invite.waitlist) return no('Daftar tunggu sedang ditutup.');
	const linked = await identitiesOf(u.id);
	return db.transaction(async (tx): Promise<{ ok: true } | Fail> => {
		const [i] = await tx.select().from(t.invitations).where(eq(t.invitations.id, inv.raw.id)).for('update');
		if (i.hostId === u.id) return no('Ini ajakanmu sendiri.');
		const b = joinBlocker(u, i, inv.category, linked, c);
		if (b) return b;
		if (i.startsAt <= new Date()) return no('Ajakannya sudah mulai.');
		const ps = await participantsOf(i.id, tx), me = ps.find((p) => p.userId === u.id);
		if (me && ['joined', 'pending', 'waiting'].includes(me.status)) return { ok: true };
		if (me?.status === 'rejected' || me?.status === 'removed') return no('Host tidak menerima permintaanmu untuk ajakan ini.');
		if (terisi(ps) < i.guests) return no('Masih ada tempat. Kamu bisa langsung gabung.');
		if (ps.filter((p) => p.status === 'waiting').length >= MAKS_TUNGGU) return no('Daftar tunggunya juga sudah penuh.');
		await tx.insert(t.participants).values({ invitationId: i.id, userId: u.id, status: 'waiting' })
			.onConflictDoUpdate({ target: [t.participants.invitationId, t.participants.userId], set: { status: 'waiting', offeredUntil: null, createdAt: new Date() } });
		return { ok: true };
	});
}
export const antrean = (ps: P[]) => ps.filter((p) => p.status === 'waiting').sort((a, b) => +a.createdAt - +b.createdAt);
/** Tawarkan tempat kosong ke antrean terdepan, dan tahan tempat itu untuk mereka sebentar. */
export async function offerNext(invitationId: string) {
	const c = await getConfig(), now = new Date();
	const r = await db.transaction(async (tx) => {
		const [i] = await tx.select().from(t.invitations).where(eq(t.invitations.id, invitationId)).for('update');
		if (!i || i.status !== 'open' || i.startsAt <= now) return null;
		const ps = await participantsOf(i.id, tx), kosong = i.guests - terisi(ps);
		const next = kosong > 0 ? antrean(ps).filter((p) => !p.offeredUntil).slice(0, kosong) : [];
		const until = new Date(Math.min(now.getTime() + c.invite.waitOfferMinutes * 6e4, i.startsAt.getTime()));
		if (next.length) await tx.update(t.participants).set({ offeredUntil: until }).where(and(eq(t.participants.invitationId, i.id), inArray(t.participants.userId, next.map((p) => p.userId))));
		return { i, until, ids: next.map((p) => p.userId) };
	});
	if (!r?.ids.length) return;
	const [p] = await db.select().from(t.places).where(eq(t.places.id, r.i.placeId));
	await notify(r.ids, 'tempat-kosong', { url: `/a/${r.i.code}`, vars: { kafe: p.name, waktu: waktu(r.i), batas: jam(r.until) } });
}
/** Lepaskan tawaran yang tidak diambil, lalu teruskan ke orang berikutnya. */
export async function sweepWaitlist() {
	const lewat = await db.update(t.participants).set({ status: 'left', offeredUntil: null }).where(and(eq(t.participants.status, 'waiting'), lt(t.participants.offeredUntil, new Date()))).returning();
	for (const p of lewat) {
		const [r] = await db.select({ i: t.invitations, p: t.places }).from(t.invitations).innerJoin(t.places, eq(t.places.id, t.invitations.placeId)).where(eq(t.invitations.id, p.invitationId));
		if (r.i.status === 'open') await notify([p.userId], 'tunggu-lewat', { url: `/a/${r.i.code}`, vars: { kafe: r.p.name, waktu: waktu(r.i) } });
	}
	const rows = await db.selectDistinct({ id: t.participants.invitationId }).from(t.participants).innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId))
		.where(and(eq(t.participants.status, 'waiting'), sql`${t.participants.offeredUntil} is null`, eq(t.invitations.status, 'open'), gt(t.invitations.startsAt, new Date())));
	for (const r of rows) await offerNext(r.id);
}

export async function confirmComing(u: User, inv: Invitation) {
	await db.update(t.participants).set({ confirmedAt: new Date() }).where(and(eq(t.participants.invitationId, inv.id), eq(t.participants.userId, u.id), eq(t.participants.status, 'joined')));
}

/** Suara kehadiran. Tidak datang hanya tercatat bila peserta itu tidak menekan "sudah sampai" dan ada peserta lain yang menyatakannya. */
export async function voteAttendance(voter: User, inv: Invitation, targetId: string, present: boolean): Promise<{ ok: true } | Fail> {
	if (inv.status !== 'completed') return no('Ajakan belum selesai.');
	if (Date.now() - inv.endsAt.getTime() > 7 * 864e5) return no('Batas mencatat kehadiran 7 hari sudah lewat.');
	const ps = (await participantsOf(inv.id)).filter((p) => p.status === 'joined');
	const me = ps.find((p) => p.userId === voter.id), him = ps.find((p) => p.userId === targetId);
	if (!me || !him || voter.id === targetId) return no('Hanya peserta yang bisa mencatat kehadiran.');
	if (me.attendance === 'absent') return no('Kamu tercatat tidak datang di ajakan ini.');
	await db.insert(t.attendanceVotes).values({ invitationId: inv.id, voterId: voter.id, targetId, present })
		.onConflictDoUpdate({ target: [t.attendanceVotes.invitationId, t.attendanceVotes.voterId, t.attendanceVotes.targetId], set: { present } });
	const v = await db.select().from(t.attendanceVotes).where(and(eq(t.attendanceVotes.invitationId, inv.id), eq(t.attendanceVotes.targetId, targetId)));
	const yes = v.filter((x) => x.present).length + (him.arrivedAt ? 1 : 0), absent = v.length - v.filter((x) => x.present).length;
	const attendance = absent > yes ? 'absent' : yes > 0 ? 'present' : 'unknown';
	await db.update(t.participants).set({ attendance }).where(and(eq(t.participants.invitationId, inv.id), eq(t.participants.userId, targetId)));
	// Memberi suara berarti hadir.
	if (me.attendance === 'unknown') await db.update(t.participants).set({ attendance: 'present' }).where(and(eq(t.participants.invitationId, inv.id), eq(t.participants.userId, voter.id)));
	return { ok: true };
}
export async function noShows(userId: string, days: number, d: Db = db): Promise<number> {
	const [r] = await d.select({ n: count() }).from(t.participants).innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId))
		.where(and(eq(t.participants.userId, userId), eq(t.participants.attendance, 'absent'), gte(t.invitations.endsAt, new Date(Date.now() - days * 864e5))));
	return r.n;
}

export async function completeInvitation(i: Invitation, c: Config) {
	const [done] = await db.update(t.invitations).set({ status: 'completed' }).where(and(eq(t.invitations.id, i.id), eq(t.invitations.status, 'open'))).returning();
	if (!done) return;
	await db.update(t.participants).set({ attendance: 'present' }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.status, 'joined'), sql`${t.participants.arrivedAt} is not null`));
	await db.update(t.participants).set({ status: 'rejected' }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.status, 'pending')));
	await db.update(t.participants).set({ status: 'left', offeredUntil: null }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.status, 'waiting')));
	const ids = await memberIds(i.id);
	const [p] = await db.select().from(t.places).where(eq(t.places.id, i.placeId));
	if (ids.length > 1) {
		await addSystem(i.id, 'Ajakan selesai. Makasih sudah datang!');
		await notify(ids, 'selesai', { url: `/a/${i.code}`, vars: { kafe: p.name } });
	}
	if (i.repeatWeekly) {
		const [h] = await db.select().from(t.users).where(eq(t.users.id, i.hostId));
		const [cat] = await db.select().from(t.categories).where(eq(t.categories.id, i.categoryId));
		const week = 7 * 864e5, startsAt = new Date(i.startsAt.getTime() + week), endsAt = new Date(i.endsAt.getTime() + week);
		// Ulangi hanya bila host dan tempatnya masih memenuhi aturan yang berlaku sekarang.
		const ok = activeNow(h).ok && trustOf(h, await identitiesOf(h.id), c.account).canHost && p.status === 'active' && cat.status === 'active' && inOpenCity(p, c)
			&& !Object.keys(cekAjakan({ ...i, startsAt, endsAt }, limitsFor(c.invite, cat), h.gender)).length && !(await clash(db, h.id, startsAt, endsAt));
		if (ok) await insertInvitation(db, { hostId: i.hostId, categoryId: i.categoryId, placeId: i.placeId, startsAt, endsAt, audience: i.audience, guests: i.guests, description: i.description, tag: i.tag, needsApproval: i.needsApproval, repeatWeekly: true });
	}
}

/** Bingkai foto hanya untuk peserta, dan baru terbuka setelah selesai supaya tidak membagikan lokasi yang sedang berlangsung. */
export const bolehBingkai = (i: Invitation, me: Pick<P, 'status' | 'attendance'> | null | undefined, c: Config) =>
	c.share.photoFrame && me?.status === 'joined' && me.attendance !== 'absent' && (i.status === 'open' || i.status === 'completed') && i.endsAt <= new Date();

/** Apakah peserta ini masih perlu menjawab "sudah pulang aman?" */
export const perluAman = (i: Invitation, me: Pick<P, 'status' | 'safe' | 'attendance'> | null) =>
	!!i.safeAskedAt && me?.status === 'joined' && !me.safe && me.attendance !== 'absent' && Date.now() - i.safeAskedAt.getTime() < 48 * 36e5;

export type Milik = Kartu & { tanyaAman: boolean; isHost: boolean; myStatus: string; unread: number; pending: number };
/** Ajakan milik pengguna: yang dibuat maupun yang diikuti. */
export async function mine(userId: string): Promise<Milik[]> {
	const rows = await db.select({
		i: t.invitations, p: t.places, joined: joinedCount, me: t.participants,
		unread: sql<number>`(select count(*)::int from messages m where m.invitation_id = ${t.invitations.id} and m.id > ${t.participants.lastReadId} and m.user_id is distinct from ${userId}::uuid and m.kind <> 'system')`,
		pending: sql<number>`(select count(*)::int from participants x where x.invitation_id = ${t.invitations.id} and x.status = 'pending')`
	}).from(t.participants)
		.innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId)).innerJoin(t.places, eq(t.places.id, t.invitations.placeId))
		.where(and(eq(t.participants.userId, userId), inArray(t.participants.status, ['joined', 'pending', 'waiting'])))
		.orderBy(desc(t.invitations.startsAt)).limit(100);
	const cards = await toCards(rows);
	return cards.map((c, n) => ({ ...c, tanyaAman: perluAman(rows[n].i, rows[n].me), isHost: rows[n].me.isHost, myStatus: rows[n].me.status, unread: rows[n].me.status === 'joined' ? rows[n].unread : 0, pending: rows[n].me.isHost ? rows[n].pending : 0 }));
}

export type Riwayat = Awaited<ReturnType<typeof history>>;
/** Riwayat publik. Hanya ajakan yang sudah selesai dan benar-benar ada temannya, supaya posisi seseorang tidak bisa dilacak. */
export async function history(userId: string, viewerId: string) {
	const rows = await db.select({ i: t.invitations, p: t.places, me: t.participants }).from(t.participants)
		.innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId)).innerJoin(t.places, eq(t.places.id, t.invitations.placeId))
		.where(and(eq(t.participants.userId, userId), eq(t.participants.status, 'joined'), eq(t.invitations.status, 'completed'),
			sql`exists (select 1 from participants x where x.invitation_id = ${t.invitations.id} and x.status = 'joined' and not x.is_host)`))
		.orderBy(desc(t.invitations.startsAt)).limit(300);
	const went = rows.filter((r) => r.me.attendance !== 'absent');
	const ids = went.map((r) => r.i.id);
	const others = ids.length ? await db.select().from(t.participants).where(and(inArray(t.participants.invitationId, ids), eq(t.participants.status, 'joined'), ne(t.participants.attendance, 'absent'), ne(t.participants.userId, userId))) : [];
	const hide = await blockedIds(viewerId);
	const visible = others.filter((o) => !hide.has(o.userId));
	const people = await publicUsers(visible.map((o) => o.userId));
	const hosted = rows.filter((r) => r.me.isHost).map((r) => ({ code: r.i.code, place: r.p.name, area: r.p.area, at: r.i.startsAt, guests: others.filter((o) => o.invitationId === r.i.id).length }));
	const cafes = new Map<string, { id: string; place: string; area: string; last: Date; n: number }>();
	for (const r of went) { const c = cafes.get(r.p.id); if (c) c.n++; else cafes.set(r.p.id, { id: r.p.id, place: r.p.name, area: r.p.area, last: r.i.startsAt, n: 1 }); }
	const friends = new Map<string, { user: PublicUser; place: string; n: number }>();
	for (const r of went) for (const o of visible.filter((x) => x.invitationId === r.i.id)) {
		const f = friends.get(o.userId), pu = people.get(o.userId);
		if (f) f.n++; else if (pu) friends.set(o.userId, { user: pu, place: r.p.name, n: 1 });
	}
	const known = rows.filter((r) => r.me.attendance !== 'unknown');
	return {
		hosted, cafes: [...cafes.values()].sort((a, b) => b.n - a.n), friends: [...friends.values()].sort((a, b) => b.n - a.n),
		stats: { host: hosted.length, join: went.filter((r) => !r.me.isHost).length, cafe: cafes.size, present: known.filter((r) => r.me.attendance === 'present').length, known: known.length }
	};
}
export { jam };
