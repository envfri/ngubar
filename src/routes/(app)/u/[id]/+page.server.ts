import { error, fail } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { history } from '#lib/server/invitations.ts';
import { linkedinTerlihat } from '#lib/server/linkedin.ts';
import { blockedIds, publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, locals }) => {
	const me = locals.user!;
	if (!/^[0-9a-f-]{36}$/.test(params.id)) error(404, 'Tidak ditemukan');
	const [u] = await db.select().from(t.users).where(eq(t.users.id, params.id));
	if (!u || !u.onboardedAt || u.status === 'closed') error(404, 'Tidak ditemukan');
	const [b] = await db.select().from(t.blocks).where(and(eq(t.blocks.blockerId, me.id), eq(t.blocks.blockedId, u.id)));
	// Orang yang memblokirmu terlihat seperti tidak ada.
	if (!b && u.id !== me.id && (await blockedIds(me.id)).has(u.id)) error(404, 'Tidak ditemukan');
	return { linkedin: (await linkedinTerlihat(me.id, [u.id]))[u.id] ?? null, u: (await publicUsers([u.id])).get(u.id)!, diblokir: !!b, sendiri: u.id === me.id, riwayat: await history(u.id, me.id) };
};
export const actions: Actions = {
	blokir: async ({ params, locals }) => {
		if (params.id === locals.user!.id) return fail(400, {});
		await db.insert(t.blocks).values({ blockerId: locals.user!.id, blockedId: params.id }).onConflictDoNothing();
		return { ok: true };
	},
	buka: async ({ params, locals }) => { await db.delete(t.blocks).where(and(eq(t.blocks.blockerId, locals.user!.id), eq(t.blocks.blockedId, params.id))); return { ok: true }; }
};
