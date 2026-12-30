import { inArray, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import type { Zona } from '../shared/time.ts';
import { chatOpen } from './chat.ts';
import { db, t } from './db/index.ts';
import { mine } from './invitations.ts';

export type Ruang = { code: string; kafe: string; startsAt: Date; tz: Zona; unread: number; isi: string; at: Date };
/** Ruang chat yang masih terbuka milik pengguna ini, pesan terbaru di atas. */
export async function ruangChat(userId: string, c: Config): Promise<Ruang[]> {
	const all = (await mine(userId)).filter((a) => a.myStatus === 'joined');
	const invs = all.length ? await db.select().from(t.invitations).where(inArray(t.invitations.code, all.map((a) => a.code))) : [];
	const last = invs.length ? await db.selectDistinctOn([t.messages.invitationId]).from(t.messages).where(inArray(t.messages.invitationId, invs.map((i) => i.id))).orderBy(t.messages.invitationId, sql`${t.messages.id} desc`) : [];
	return all.flatMap((a) => {
		const i = invs.find((x) => x.code === a.code)!, m = last.find((x) => x.invitationId === i.id);
		return chatOpen(i, c.safety.chatCloseHours) ? [{ code: a.code, kafe: a.place.name, startsAt: a.startsAt, tz: a.place.tz, unread: a.unread, isi: m ? (m.kind === 'photo' ? 'Foto' : m.body) : 'Belum ada pesan', at: m?.createdAt ?? i.createdAt }] : [];
	}).sort((a, b) => +b.at - +a.at);
}
