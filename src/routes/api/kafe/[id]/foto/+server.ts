import { json } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { addPhoto } from '#lib/server/places.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { ImageError } from '#lib/server/storage.ts';
import { activeNow } from '#lib/server/users.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const u = locals.user!, act = activeNow(u);
	if (!act.ok) return json(act, { status: 403 });
	if (!(await getConfig()).map.allowPhotos) return json({ ok: false, message: 'Kiriman foto sedang ditutup.' }, { status: 403 });
	if (!allow(`foto-kafe:${u.id}`, 10, 3600)) return json({ ok: false, message: 'Terlalu banyak foto. Coba lagi nanti.' }, { status: 429 });
	const f = (await request.formData()).get('foto');
	if (!(f instanceof File) || !/^[0-9a-f-]{36}$/.test(params.id)) return json({ ok: false, message: 'Foto tidak terbaca.' }, { status: 400 });
	try { const r = await addPhoto(params.id, Buffer.from(await f.arrayBuffer()), u.id, false); return json(r, { status: r.ok ? 200 : 400 }); }
	catch (e) { if (e instanceof ImageError) return json({ ok: false, message: e.message }, { status: 400 }); throw e; }
};
