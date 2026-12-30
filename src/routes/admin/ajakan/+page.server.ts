import { fail } from '@sveltejs/kit';
import { and, desc, eq, gt, ilike, or, sql } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import { cancel } from '#lib/server/invitations.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 60), s = url.searchParams.get('status') ?? 'aktif', hal = Math.max(1, Number(url.searchParams.get('hal')) || 1);
	const w = and(q ? or(ilike(t.places.name, `%${q}%`), ilike(t.users.fullName, `%${q}%`), eq(t.invitations.code, q)) : undefined, s === 'aktif' ? and(eq(t.invitations.status, 'open'), gt(t.invitations.endsAt, new Date())) : undefined);
	const rows = await db.select({ i: t.invitations, kafe: t.places.name, area: t.places.area, tz: t.places.tz, n: sql<number>`(select count(*)::int from participants x where x.invitation_id = ${t.invitations.id} and x.status = 'joined' and not x.is_host)` }).from(t.invitations).innerJoin(t.places, eq(t.places.id, t.invitations.placeId)).innerJoin(t.users, eq(t.users.id, t.invitations.hostId)).where(w).orderBy(desc(t.invitations.startsAt)).limit(51).offset((hal - 1) * 50);
	const pu = await publicUsers(rows.map((r) => r.i.hostId));
	return { q, s, hal, lanjut: rows.length > 50, rows: rows.slice(0, 50).map((r) => ({ code: r.i.code, kafe: r.kafe, area: r.area, tz: r.tz, at: r.i.startsAt, end: r.i.endsAt, status: r.i.status, guests: r.i.guests, n: r.n, audience: r.i.audience, description: r.i.description, host: pu.get(r.i.hostId)! })) };
};
export const actions: Actions = {
	hentikan: async ({ request, locals }) => {
		const f = await request.formData(), alasan = String(f.get('alasan') ?? '').trim().slice(0, 200), [i] = await db.select().from(t.invitations).where(eq(t.invitations.code, String(f.get('kode'))));
		if (alasan.length < 5) return fail(400, { message: 'Tulis alasannya, minimal 5 huruf. Peserta akan membacanya.' });
		if (!i || !(await cancel(i, alasan, 'removed'))) return fail(400, { message: 'Ajakan ini sudah tidak terbuka.' });
		await audit(locals.user!.id, 'ajakan.hentikan', i.code, { alasan });
		return { ok: 'Ajakan dihentikan dan pesertanya dikabari.' };
	}
};
