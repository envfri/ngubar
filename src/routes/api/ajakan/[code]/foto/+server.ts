import { json } from '@sveltejs/kit';
import { chatOpen, isMember, send } from '#lib/server/chat.ts';
import { getConfig } from '#lib/server/config.ts';
import { getInvitation } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { ImageError, saveImage } from '#lib/server/storage.ts';
import { activeNow } from '#lib/server/users.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const u = locals.user!, inv = await getInvitation(params.code);
	if (!inv || !(await isMember(inv.raw.id, u.id))) return json({ ok: false, message: 'Kamu tidak ada di ajakan ini.' }, { status: 404 });
	const act = activeNow(u);
	if (!act.ok) return json(act, { status: 403 });
	if (!chatOpen(inv.raw, (await getConfig()).safety.chatCloseHours)) return json({ ok: false, message: 'Chat ajakan ini sudah ditutup.' }, { status: 400 });
	if (!allow(`foto:${u.id}`, 15, 600)) return json({ ok: false, message: 'Terlalu banyak foto. Tunggu beberapa menit.' }, { status: 429 });
	const f = (await request.formData()).get('foto');
	if (!(f instanceof File)) return json({ ok: false, message: 'Foto tidak terbaca.' }, { status: 400 });
	try {
		const fileKey = await saveImage('chat', Buffer.from(await f.arrayBuffer()), u.id, inv.raw.id);
		return json(await send(u, inv.raw, { kind: 'photo', fileKey, body: '' }));
	} catch (e) { if (e instanceof ImageError) return json({ ok: false, message: e.message }, { status: 400 }); throw e; }
};
