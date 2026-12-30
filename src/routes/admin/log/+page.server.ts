import { desc, eq, ilike, or } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 60), hal = Math.max(1, Number(url.searchParams.get('hal')) || 1);
	const rows = await db.select({ l: t.auditLog, nama: t.users.fullName }).from(t.auditLog).leftJoin(t.users, eq(t.users.id, t.auditLog.actorId)).where(q ? or(ilike(t.auditLog.action, `%${q}%`), ilike(t.auditLog.target, `%${q}%`), ilike(t.users.fullName, `%${q}%`)) : undefined).orderBy(desc(t.auditLog.id)).limit(101).offset((hal - 1) * 100);
	return { q, hal, lanjut: rows.length > 100, rows: rows.slice(0, 100).map(({ l, nama }) => ({ id: l.id, nama: nama ?? 'Sistem', action: l.action, target: l.target, detail: JSON.stringify(l.detail) === '{}' ? '' : JSON.stringify(l.detail), at: l.createdAt })) };
};
