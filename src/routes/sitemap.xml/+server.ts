import { error } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { env } from '#lib/server/env.ts';
import { currentDocs } from '#lib/server/legal.ts';
import type { RequestHandler } from './$types';
/** Hanya halaman umum. Ajakan dan profil orang tidak pernah didaftarkan ke mesin pencari. */
export const GET: RequestHandler = async () => {
	const c = await getConfig();
	if (!c.seo.index) error(404, 'Tidak ditemukan');
	const hal: [string, Date?][] = [['/masuk'], ['/tentang'], ...(await currentDocs()).map((d): [string, Date] => [`/legal/${d.slug}`, d.createdAt]), ...(c.donation.enabled && c.donation.url ? [['/donasi'] as [string]] : [])];
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${hal.map(([p, d]) => `<url><loc>${env.origin}${p}</loc>${d ? `<lastmod>${d.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
