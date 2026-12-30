import { json } from '@sveltejs/kit';
import { isMember, KABAR, listMessages, send, type Send } from '#lib/server/chat.ts';
import { getInvitation } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { activeNow } from '#lib/server/users.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, url, locals }) => {
	const inv = await getInvitation(params.code);
	if (!inv || !(await isMember(inv.raw.id, locals.user!.id))) return json({ ok: false }, { status: 404 });
	return json({ ok: true, pesan: await listMessages(inv.raw.id, Math.max(0, Math.trunc(Number(url.searchParams.get('setelah')) || 0))) });
};
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const u = locals.user!, inv = await getInvitation(params.code);
	if (!inv || !(await isMember(inv.raw.id, u.id))) return json({ ok: false, message: 'Kamu tidak ada di ajakan ini.' }, { status: 404 });
	const act = activeNow(u);
	if (!act.ok) return json(act, { status: 403 });
	if (!allow(`pesan:${u.id}`, 30, 60)) return json({ ok: false, message: 'Pelan-pelan, pesanmu terlalu cepat.' }, { status: 429 });
	const b = (await request.json().catch(() => null)) as { body?: unknown; force?: unknown; quick?: unknown } | null;
	let s: Send;
	if (typeof b?.quick === 'string' && Object.hasOwn(KABAR, b.quick)) s = { kind: 'quick', quick: b.quick as keyof typeof KABAR };
	else if (typeof b?.body === 'string') s = { kind: 'text', body: b.body, force: b.force === true };
	else return json({ ok: false, message: 'Pesan tidak terbaca.' }, { status: 400 });
	const r = await send(u, inv.raw, s);
	return json(r, { status: r.ok ? 200 : 400 });
};
