import { getConfig } from '#lib/server/config.ts';
import { daftarKota } from '#lib/server/places.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const c = await getConfig();
	const semua = c.map.nationwide ? await daftarKota(c) : [];
	return { nasional: semua.length ? { kota: semua.length, kafe: semua.reduce((n, k) => n + k.n, 0) } : null, masuk: !!locals.user, usia: c.account.minAge, tamu: c.invite.maxGuests, linkedin: c.account.requireLinkedin, kota: c.map.cities.map((k) => k.name), kontak: c.site.contactEmail };
};
