import { and, eq } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { validEndpoint } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ request, locals }) => {
	const b = (await request.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
	if (!b?.endpoint || !b.keys?.p256dh || !b.keys.auth || !validEndpoint(b.endpoint) || b.keys.p256dh.length > 200 || b.keys.auth.length > 100) return new Response('Langganan tidak valid', { status: 400 });
	const v = { userId: locals.user!.id, p256dh: b.keys.p256dh, auth: b.keys.auth };
	await db.insert(t.pushSubs).values({ endpoint: b.endpoint, ...v }).onConflictDoUpdate({ target: t.pushSubs.endpoint, set: v });
	return new Response(null, { status: 204 });
};
export const DELETE: RequestHandler = async ({ request, locals }) => {
	const b = (await request.json().catch(() => ({}))) as { endpoint?: string };
	if (b.endpoint) await db.delete(t.pushSubs).where(and(eq(t.pushSubs.endpoint, b.endpoint), eq(t.pushSubs.userId, locals.user!.id)));
	return new Response(null, { status: 204 });
};
