import { and, desc, eq, asc, ne, sql } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { audit } from '#lib/server/audit.ts';
import { needHelp } from '#lib/server/safe.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const s = url.searchParams.get('status') === 'selesai' ? 'selesai' : 'menunggu';
	const rows = await db.select({ r: t.reports, kafe: t.places.name, at: t.invitations.startsAt, n: sql<number>`(select count(*)::int from reports x where x.reported_id = ${t.reports.reportedId})`, w: sql<number>`(select count(*)::int from sanctions s where s.user_id = ${t.reports.reportedId} and s.kind <> 'restore')` }).from(t.reports)
		.leftJoin(t.invitations, eq(t.invitations.id, t.reports.invitationId)).leftJoin(t.places, eq(t.places.id, t.invitations.placeId))
		.where(s === 'menunggu' ? eq(t.reports.status, 'open') : ne(t.reports.status, 'open')).orderBy(...(s === 'menunggu' ? [desc(t.reports.severe), asc(t.reports.createdAt)] : [desc(t.reports.handledAt)])).limit(100);
	const pu = await publicUsers(rows.map((x) => x.r.reportedId));
	const held = await db.select().from(t.heldMessages).orderBy(desc(t.heldMessages.id)).limit(12), hu = await publicUsers(held.map((h) => h.userId));
	return { bantu: (await needHelp()).map((x) => ({ inv: x.i.id, user: x.me.userId, nama: x.nama, nomor: x.nomor, kafe: x.kafe, at: x.me.safeAt!, note: x.me.safeNote, code: x.i.code })), s, rows: rows.map(({ r, ...x }) => ({ id: r.id, category: r.category, detail: r.detail, severe: r.severe, status: r.status, resolution: r.resolution, at: r.createdAt, orang: pu.get(r.reportedId)!, kafe: x.kafe, kapan: x.at, n: x.n, w: x.w })), held: held.map((h) => ({ id: h.id, reasons: h.reasons, excerpt: h.excerpt, sent: h.sentAnyway, at: h.createdAt, orang: hu.get(h.userId)! })) };
};
export const actions: Actions = {
	tangani: async ({ request, locals }) => {
		const f = await request.formData(), inv = String(f.get('inv')), user = String(f.get('user')), catatan = String(f.get('catatan') ?? '').trim().slice(0, 300);
		if (![inv, user].every((x) => /^[0-9a-f-]{36}$/.test(x))) return { ok: false };
		await db.update(t.participants).set({ safeHandledAt: new Date() }).where(and(eq(t.participants.invitationId, inv), eq(t.participants.userId, user), eq(t.participants.safe, 'help')));
		await audit(locals.user!.id, 'aman.ditangani', user, { catatan });
		return { ok: true };
	}
};
