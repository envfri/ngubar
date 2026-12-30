import { and, eq, gt, inArray, isNull, lt, ne } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { db, t } from './db/index.ts';
import type { Invitation, User } from './db/schema.ts';
import { notify } from './notify.ts';
import { publicUsers } from './users.ts';

/** Tanya sekali ke tiap peserta setelah ajakan selesai. Ajakan yang selesai lebih dari sehari lalu dilewati. */
export async function askSafe(c: Config) {
	if (!c.safety.safeCheck) return;
	const now = Date.now();
	const due = await db.update(t.invitations).set({ safeAskedAt: new Date() }).where(and(eq(t.invitations.status, 'completed'), isNull(t.invitations.safeAskedAt), lt(t.invitations.endsAt, new Date(now - c.safety.safeCheckMinutes * 6e4)), gt(t.invitations.endsAt, new Date(now - 864e5)))).returning();
	for (const i of due) {
		const ps = await db.select().from(t.participants).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.status, 'joined')));
		if (ps.length < 2) continue;
		const [p] = await db.select().from(t.places).where(eq(t.places.id, i.placeId));
		await notify(ps.filter((x) => x.attendance !== 'absent' && !x.safe).map((x) => x.userId), 'pulang', { url: `/a/${i.code}/pulang`, vars: { kafe: p.name } });
	}
}
const punya = (i: Invitation, userId: string) => and(eq(t.participants.invitationId, i.id), eq(t.participants.userId, userId), eq(t.participants.status, 'joined'));
export async function answerSafe(u: User, i: Invitation, safe: 'ok' | 'help', kafe: string) {
	const [old] = await db.select().from(t.participants).where(punya(i, u.id));
	if (!old) return false;
	// Permintaan bantuan tidak hilang walau kemudian dijawab aman: bisa saja orang lain yang memegang HP-nya.
	if (safe === 'ok' && old.safe === 'help') await db.update(t.participants).set({ safeNote: `${old.safeNote ?? ''}\n[Lalu menjawab sudah aman]`.trim() }).where(punya(i, u.id));
	else await db.update(t.participants).set({ safe, safeAt: new Date(), ...(safe === 'help' ? { safeHandledAt: null } : {}) }).where(punya(i, u.id));
	if (safe === 'help' && old.safe !== 'help') {
		const me = (await publicUsers([u.id])).get(u.id)!, mods = await db.select({ id: t.users.id }).from(t.users).where(inArray(t.users.role, ['owner', 'moderator']));
		await notify(mods.map((m) => m.id), 'admin-aman', { url: '/admin/laporan', vars: { orang: me.nama, kafe } });
	}
	return true;
}
export const noteSafe = (u: User, i: Invitation, note: string) => db.update(t.participants).set({ safeNote: note }).where(and(punya(i, u.id), eq(t.participants.safe, 'help')));
export const needHelp = () => db.select({ me: t.participants, i: t.invitations, kafe: t.places.name, nomor: t.users.phone, nama: t.users.fullName }).from(t.participants)
	.innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId)).innerJoin(t.places, eq(t.places.id, t.invitations.placeId)).innerJoin(t.users, eq(t.users.id, t.participants.userId))
	.where(and(eq(t.participants.safe, 'help'), isNull(t.participants.safeHandledAt), ne(t.users.status, 'closed')));
