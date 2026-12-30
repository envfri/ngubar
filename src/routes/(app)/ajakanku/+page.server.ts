import { mine } from '#lib/server/invitations.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const all = await mine(locals.user!.id), now = new Date();
	const nanti = all.filter((a) => a.status === 'open' && a.endsAt > now).reverse();
	return { aman: all.filter((a) => a.tanyaAman).map((a) => ({ code: a.code, kafe: a.place.name })), nanti, lalu: all.filter((a) => !nanti.includes(a) && a.myStatus === 'joined') };
};
