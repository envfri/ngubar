import { and, asc, desc, eq, gt } from 'drizzle-orm';
import { periksaPesan, samarkan, type Alasan } from '../shared/filter.ts';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import type { Invitation, MessageKind, User } from './db/schema.ts';
import { notify } from './notify.ts';
import { publicUsers } from './users.ts';
import { emit } from './ws.ts';

export type Pesan = { id: number; userId: string | null; kind: MessageKind; body: string; photo: string | null; photoGone: boolean; at: Date };
const view = (m: typeof t.messages.$inferSelect): Pesan => ({
	id: m.id, userId: m.userId, kind: m.kind, body: m.body, photo: m.fileKey ? `/foto/${m.fileKey}` : null, photoGone: m.kind === 'photo' && !m.fileKey, at: m.createdAt
});
const members = async (invitationId: string) =>
	(await db.select({ id: t.participants.userId, read: t.participants.lastReadId }).from(t.participants).where(and(eq(t.participants.invitationId, invitationId), eq(t.participants.status, 'joined'))));

export const chatClosesAt = (i: Pick<Invitation, 'endsAt'>, hours: number) => new Date(i.endsAt.getTime() + hours * 36e5);
export const chatOpen = (i: Invitation, hours: number) => (i.status === 'open' || i.status === 'completed') && chatClosesAt(i, hours) > new Date();

export async function isMember(invitationId: string, userId: string) {
	const [p] = await db.select().from(t.participants).where(and(eq(t.participants.invitationId, invitationId), eq(t.participants.userId, userId)));
	return p?.status === 'joined' ? p : null;
}
export async function listMessages(invitationId: string, after = 0): Promise<Pesan[]> {
	const q = db.select().from(t.messages);
	if (after) return (await q.where(and(eq(t.messages.invitationId, invitationId), gt(t.messages.id, after))).orderBy(asc(t.messages.id)).limit(200)).map(view);
	return (await q.where(eq(t.messages.invitationId, invitationId)).orderBy(desc(t.messages.id)).limit(200)).reverse().map(view);
}
async function add(v: typeof t.messages.$inferInsert) {
	const [m] = await db.insert(t.messages).values(v).returning();
	const ms = await members(m.invitationId);
	const [i] = await db.select({ code: t.invitations.code }).from(t.invitations).where(eq(t.invitations.id, m.invitationId));
	emit(ms.map((x) => x.id), { type: 'pesan', code: i.code, pesan: view(m) });
	return { m: view(m), ms, code: i.code };
}
export const addSystem = (invitationId: string, body: string) => add({ invitationId, kind: 'system', body });

export const KABAR = { sampai: 'Aku sudah sampai.', telat: 'Maaf, aku telat sekitar 10 menit.', jadi: 'Aku jadi datang.' } as const;
export type Send = { kind: 'text'; body: string; force: boolean } | { kind: 'photo'; fileKey: string; body: string } | { kind: 'quick'; quick: keyof typeof KABAR };
export type SendOut = { ok: true; pesan: Pesan } | { ok: false; held?: Alasan[]; message: string };

export async function send(u: User, i: Invitation, s: Send): Promise<SendOut> {
	const c = await getConfig();
	if (!chatOpen(i, c.safety.chatCloseHours)) return { ok: false, message: 'Chat ajakan ini sudah ditutup.' };
	let body = s.kind === 'quick' ? KABAR[s.quick] : s.body.trim();
	if (body.length > 1000) return { ok: false, message: 'Pesan terlalu panjang.' };
	if (s.kind === 'text' && !body) return { ok: false, message: 'Pesan masih kosong.' };
	let flags: Alasan[] = [];
	if (s.kind !== 'quick' && c.safety.holdMessages && body) {
		flags = periksaPesan(body);
		if (flags.length) {
			const force = s.kind === 'text' && s.force;
			await db.insert(t.heldMessages).values({ invitationId: i.id, userId: u.id, reasons: flags, excerpt: samarkan(body), sentAnyway: force });
			if (s.kind === 'photo') { body = ''; flags = []; }
			else if (!force) return { ok: false, held: flags, message: 'Pesan ditahan.' };
		}
	}
	if (s.kind === 'quick' && s.quick === 'sampai')
		await db.update(t.participants).set({ arrivedAt: new Date(), confirmedAt: new Date() }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.userId, u.id)));
	if (s.kind === 'quick' && s.quick === 'jadi')
		await db.update(t.participants).set({ confirmedAt: new Date() }).where(and(eq(t.participants.invitationId, i.id), eq(t.participants.userId, u.id)));
	const { m, ms, code } = await add({ invitationId: i.id, userId: u.id, kind: s.kind, body, fileKey: s.kind === 'photo' ? s.fileKey : null, flags });
	await markRead(i.id, u.id, m.id);
	const [p] = await db.select({ name: t.places.name }).from(t.places).where(eq(t.places.id, i.placeId));
	const me = (await publicUsers([u.id])).get(u.id)!;
	await notify(ms.map((x) => x.id).filter((id) => id !== u.id), 'pesan', {
		url: `/a/${code}/chat`, inbox: false, vars: { orang: me.nama, kafe: p.name, isi: s.kind === 'photo' ? 'Mengirim foto' : m.body.slice(0, 120) }
	});
	return { ok: true, pesan: m };
}
export async function markRead(invitationId: string, userId: string, id: number) {
	await db.update(t.participants).set({ lastReadId: id }).where(and(eq(t.participants.invitationId, invitationId), eq(t.participants.userId, userId)));
}
