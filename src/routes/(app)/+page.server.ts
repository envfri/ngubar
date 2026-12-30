import { myAreas } from '#lib/server/area.ts';
import { getConfig } from '#lib/server/config.ts';
import { openInvitations } from '#lib/server/invitations.ts';
import { db, t } from '#lib/server/db/index.ts';
import { asc, ne } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals, url, depends }) => {
	depends('app:peta');
	const c = await getConfig();
	const [ajakan, kategori] = await Promise.all([
		openInvitations(locals.user!),
		db.select({ id: t.categories.id, name: t.categories.name, status: t.categories.status }).from(t.categories).where(ne(t.categories.status, 'off')).orderBy(asc(t.categories.sort))
	]);
	return { area: (await myAreas(locals.user!.id)).length, kabari: c.notify.areaAlerts, ajakan, kategori, peta: { style: c.map.styleUrl, nasional: c.map.nationwide, pusat: c.map.cities[0], pilihKota: c.map.nationwide || c.map.cities.length > 1, radius: c.map.defaultRadiusKm }, baru: url.searchParams.has('baru') };
};
