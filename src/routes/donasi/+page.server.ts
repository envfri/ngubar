import { error } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async () => {
	const c = await getConfig();
	if (!c.donation.enabled || !c.donation.url) error(404, 'Tidak ditemukan');
	return { url: c.donation.url, site: c.site.name };
};
