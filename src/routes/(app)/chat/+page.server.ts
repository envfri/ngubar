import { inArray, sql } from 'drizzle-orm';
import { chatOpen } from '#lib/server/chat.ts';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { mine } from '#lib/server/invitations.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const c = await getConfig(), all = (await mine(locals.user!.id)).filter((a) => a.myStatus === 'joined');
	const invs = all.length ? await db.select().from(t.invitations).where(inArray(t.invitations.code, all.map((a) => a.code))) : [];
	const last = invs.length ? await db.selectDistinctOn([t.messages.invitationId]).from(t.messages).where(inArray(t.messages.invitationId, invs.map((i) => i.id))).orderBy(t.messages.invitationId, sql`${t.messages.id} desc`) : [];
	return { ruang: all.map((a) => {
		const i = invs.find((x) => x.code === a.code)!, m = last.find((x) => x.invitationId === i.id);
		return { code: a.code, kafe: a.place.name, startsAt: a.startsAt, unread: a.unread, buka: chatOpen(i, c.safety.chatCloseHours), isi: m ? (m.kind === 'photo' ? 'Foto' : m.body) : 'Belum ada pesan', at: m?.createdAt ?? i.createdAt };
	}).filter((r) => r.buka).sort((a, b) => +b.at - +a.at) };
};
