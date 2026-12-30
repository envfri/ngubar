import { error } from '@sveltejs/kit';
import { renderCard } from '#lib/server/card.ts';
import { getConfig } from '#lib/server/config.ts';
import { getInvitation } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
const cache = new Map<string, Uint8Array<ArrayBuffer>>();
export const GET: RequestHandler = async ({ params, url, getClientAddress }) => {
	const inv = await getInvitation(params.code);
	if (!inv || inv.raw.status === 'removed') error(404, 'Tidak ditemukan');
	const j = url.searchParams.get('jenis'), kind = j === 'og' || j === 'story' ? j : 'post';
	const site = (await getConfig()).site.name;
	const key = [params.code, kind, inv.card.left, inv.raw.status, inv.card.host.nama, inv.card.host.linkedin, site].join('|');
	let png = cache.get(key);
	if (!png) {
		if (!allow(`kartu:${getClientAddress()}`, 40, 60)) error(429, 'Terlalu sering');
		png = new Uint8Array(renderCard(inv.card, kind, site));
		if (cache.size > 200) cache.delete(cache.keys().next().value!);
		cache.set(key, png);
	}
	return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' } });
};
