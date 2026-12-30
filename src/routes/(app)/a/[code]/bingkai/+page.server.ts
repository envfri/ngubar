import { error, redirect } from '@sveltejs/kit';
import { isMember } from '#lib/server/chat.ts';
import { getConfig } from '#lib/server/config.ts';
import { env } from '#lib/server/env.ts';
import { bolehBingkai, getInvitation } from '#lib/server/invitations.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, locals }) => {
	const inv = await getInvitation(params.code), c = await getConfig();
	if (!inv) error(404, 'Tidak ditemukan');
	if (!bolehBingkai(inv.raw, await isMember(inv.raw.id, locals.user!.id), c)) redirect(303, `/a/${params.code}`);
	return { code: params.code, kafe: inv.place.name, area: inv.place.area, mulai: inv.raw.startsAt, tz: inv.place.tz, tulisan: c.share.caption, tagar: c.share.hashtag, alamat: new URL(env.origin).host };
};
