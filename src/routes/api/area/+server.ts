import { json } from '@sveltejs/kit';
import { areaList, kunci, MAKS_AREA, myAreas, setAreas } from '#lib/server/area.ts';
import { getConfig } from '#lib/server/config.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ locals }) => json({ semua: await areaList(await getConfig()), pilih: (await myAreas(locals.user!.id)).map(kunci), maks: MAKS_AREA });
export const PUT: RequestHandler = async ({ locals, request }) => {
	const c = await getConfig(), b = (await request.json().catch(() => null)) as { pilih?: unknown } | null;
	if (!c.notify.areaAlerts) return json({ ok: false, message: 'Kabar area sedang ditutup.' }, { status: 403 });
	if (!allow(`area:${locals.user!.id}`, 30, 600)) return json({ ok: false, message: 'Terlalu sering mengubah. Tunggu sebentar.' }, { status: 429 });
	if (!Array.isArray(b?.pilih) || !b.pilih.every((x) => typeof x === 'string') || !(await setAreas(locals.user!.id, b.pilih, c))) return json({ ok: false, message: 'Pilihan area tidak dikenal. Muat ulang halaman.' }, { status: 400 });
	return json({ ok: true });
};
