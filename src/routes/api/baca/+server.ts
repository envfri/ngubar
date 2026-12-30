import { isMember, markRead } from '#lib/server/chat.ts';
import { getInvitation } from '#lib/server/invitations.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ request, locals }) => {
	const b = (await request.json().catch(() => ({}))) as { kode?: string; id?: number };
	const inv = b.kode ? await getInvitation(String(b.kode)) : null, p = inv && (await isMember(inv.raw.id, locals.user!.id));
	if (inv && p && Number.isInteger(b.id) && b.id! > p.lastReadId && b.id! < 2 ** 31) await markRead(inv.raw.id, locals.user!.id, b.id!);
	return new Response(null, { status: 204 });
};
