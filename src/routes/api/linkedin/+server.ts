import { json } from '@sveltejs/kit';
import { kirimLinkedin } from '#lib/server/linkedin.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
export const PUT: RequestHandler = async ({ locals, request }) => {
	const b = (await request.json().catch(() => null)) as { linkedin?: unknown; nama?: unknown } | null;
	if (!allow(`linkedin:${locals.user!.id}`, 10, 3600)) return json({ ok: false, message: 'Terlalu sering mengganti. Coba lagi nanti.' }, { status: 429 });
	if (typeof b?.linkedin !== 'string') return json({ ok: false, message: 'Isi username LinkedIn-mu.' }, { status: 400 });
	const r = await kirimLinkedin(locals.user!, b.linkedin.slice(0, 300), typeof b.nama === 'string' ? b.nama : undefined);
	return json(r, { status: r.ok ? 200 : 400 });
};
