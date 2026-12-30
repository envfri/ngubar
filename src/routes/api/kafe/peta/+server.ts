import { json } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { kafeDiPeta } from '#lib/server/places.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
/** Titik kafe di area peta yang sedang dilihat. */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!allow(`peta:${locals.user!.id}`, 240, 60)) return json({ kafe: [] }, { status: 429 });
	const [w, s, e, n, z] = ['w', 's', 'e', 'n', 'z'].map((k) => Number(url.searchParams.get(k) ?? NaN));
	if (![w, s, e, n, z].every(Number.isFinite) || w >= e || s >= n || e - w > 3 || n - s > 3 || z < 11) return json({ kafe: [] }, { status: 400 });
	return json({ kafe: await kafeDiPeta({ w, s, e, n }, z, await getConfig()) }, { headers: { 'cache-control': 'private, max-age=300' } });
};
