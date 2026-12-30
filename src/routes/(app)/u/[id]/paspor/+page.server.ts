import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { history } from '#lib/server/invitations.ts';
import { blockedIds, publicUsers } from '#lib/server/users.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, locals }) => {
	const me = locals.user!, [u] = /^[0-9a-f-]{36}$/.test(params.id) ? await db.select().from(t.users).where(eq(t.users.id, params.id)) : [];
	if (!u?.onboardedAt || u.status === 'closed' || (u.id !== me.id && (await blockedIds(me.id)).has(u.id))) error(404, 'Tidak ditemukan');
	return { u: (await publicUsers([u.id])).get(u.id)!, sendiri: u.id === me.id, caps: (await history(u.id, me.id)).cafes.sort((a, b) => +b.last - +a.last) };
};
