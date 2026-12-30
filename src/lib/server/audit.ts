import { db, t, type Db } from './db/index.ts';
export async function audit(actorId: string | null, action: string, target = '', detail: Record<string, unknown> = {}, d: Db = db) {
	await d.insert(t.auditLog).values({ actorId, action, target, detail });
}
