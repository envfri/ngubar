import { error } from '@sveltejs/kit';
import { env } from '#lib/server/env.ts';
import { getInvitation } from '#lib/server/invitations.ts';
import { hariRelatif, rentang } from '#lib/shared/time.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, locals, url }) => {
	const inv = await getInvitation(params.code);
	if (!inv || inv.raw.status === 'removed') error(404, 'Tidak ditemukan');
	const a = inv.card;
	return { code: a.code, kafe: a.place.name, link: `${env.origin}/a/${a.code}`, baru: url.searchParams.has('baru'), milikku: inv.raw.hostId === locals.user!.id,
		teks: `${a.description || 'Ngopi bareng, yuk!'}\n${a.place.name}, ${hariRelatif(a.startsAt, a.place.tz)} ${rentang(a.startsAt, a.endsAt, a.place.tz)}` };
};
