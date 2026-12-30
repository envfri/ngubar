import { getConfig } from '#lib/server/config.ts';
import { env } from '#lib/server/env.ts';
import type { RequestHandler } from './$types';
/** Halaman ajakan sengaja boleh dibuka robot supaya kartu pratinjaunya muncul saat dibagikan. Yang menjaganya di luar mesin pencari adalah tanda noindex di halamannya. */
export const GET: RequestHandler = async () => {
	const c = await getConfig();
	return new Response(`User-agent: *\nDisallow: /api/\nDisallow: /auth/\nDisallow: /foto/\n${c.seo.index ? `\nSitemap: ${env.origin}/sitemap.xml\n` : ''}`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
