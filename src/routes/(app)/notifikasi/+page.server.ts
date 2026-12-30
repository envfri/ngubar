import { and, desc, eq, isNull } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const id = locals.user!.id, n = await db.select().from(t.notifications).where(eq(t.notifications.userId, id)).orderBy(desc(t.notifications.id)).limit(60);
	await db.update(t.notifications).set({ readAt: new Date() }).where(and(eq(t.notifications.userId, id), isNull(t.notifications.readAt)));
	return { n: n.map((x) => ({ id: x.id, title: x.title, body: x.body, url: x.url, baru: !x.readAt, at: x.createdAt })) };
};
