import { getConfig } from '#lib/server/config.ts';
import { env } from '#lib/server/env.ts';
import type { LayoutServerLoad } from './$types';
export const load: LayoutServerLoad = async () => {
	const c = await getConfig();
	return { seo: { situs: c.site.name, asal: env.origin, judul: c.seo.title, uraian: c.seo.description, indeks: c.seo.index, google: c.seo.googleVerification } };
};
