import { json } from '@sveltejs/kit';
import { areaList, kunci, MAKS_AREA, myAreas, setAreas } from '#lib/server/area.ts';
import { getConfig } from '#lib/server/config.ts';
import { daftarKota } from '#lib/server/places.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
/** Tanpa ?kota: daftar kota dan pilihan sekarang. Dengan ?kota: kecamatan di kota itu. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const c = await getConfig(), kota = url.searchParams.get('kota');
	if (kota !== null) return json({ area: await areaList(c, kota.slice(0, 60)) });
	return json({ kota: (await daftarKota(c)).map((k) => k.name).sort((a, b) => a.replace(/^(Kota|Kab\.) /, '').localeCompare(b.replace(/^(Kota|Kab\.) /, ''), 'id')), pilih: (await myAreas(locals.user!.id)).map(kunci), maks: MAKS_AREA });
};
export const PUT: RequestHandler = async ({ locals, request }) => {
	const c = await getConfig(), b = (await request.json().catch(() => null)) as { pilih?: unknown } | null;
	if (!c.notify.areaAlerts) return json({ ok: false, message: 'Kabar area sedang ditutup.' }, { status: 403 });
	if (!allow(`area:${locals.user!.id}`, 30, 600)) return json({ ok: false, message: 'Terlalu sering mengubah. Tunggu sebentar.' }, { status: 429 });
	if (!Array.isArray(b?.pilih) || !b.pilih.every((x) => typeof x === 'string') || !(await setAreas(locals.user!.id, b.pilih, c))) return json({ ok: false, message: 'Pilihan area tidak dikenal. Muat ulang halaman.' }, { status: 400 });
	return json({ ok: true });
};
