import { getConfig } from '#lib/server/config.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const c = await getConfig();
	return { masuk: !!locals.user, usia: c.account.minAge, tamu: c.invite.maxGuests, linkedin: c.account.requireLinkedin, kota: c.map.cities.map((k) => k.name), kontak: c.site.contactEmail };
};
