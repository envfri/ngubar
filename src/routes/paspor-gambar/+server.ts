import { error } from '@sveltejs/kit';
import { renderPassport } from '#lib/server/card.ts';
import { getConfig } from '#lib/server/config.ts';
import { history } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { namaPublik } from '#lib/shared/names.ts';
import type { RequestHandler } from './$types';
/** Gambar paspor milik pengguna yang sedang masuk. Orang lain tidak bisa mengambil gambar paspormu dari sini. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const u = locals.user!;
	if (!allow(`paspor:${u.id}`, 20, 600)) error(429, 'Terlalu sering');
	const { cafes } = await history(u.id, u.id);
	if (!cafes.length) error(404, 'Belum ada stempel');
	return new Response(new Uint8Array(renderPassport(namaPublik(u.fullName), cafes, (await getConfig()).site.name, url.searchParams.get('jenis') === 'story')), { headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' } });
};
