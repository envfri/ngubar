import { and, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { umur } from '#lib/shared/time.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80), s = url.searchParams.get('saring') ?? 'semua', hal = Math.max(1, Number(url.searchParams.get('hal')) || 1), d = q.replace(/\D/g, '').replace(/^(62|0)/, '');
	const rows = await db.select({ u: t.users, li: sql<boolean>`exists(select 1 from identities i where i.user_id = users.id and i.provider = 'linkedin')`, lap: sql<number>`(select count(*)::int from reports r where r.reported_id = users.id and r.status <> 'dismissed')` }).from(t.users)
		.where(and(isNotNull(t.users.onboardedAt), q ? or(ilike(t.users.fullName, `%${q}%`), ilike(t.users.email, `%${q}%`), d.length >= 5 ? ilike(t.users.phone, `%${d}%`) : undefined) : undefined,
			s === 'nama' ? eq(t.users.nameMatch, 'mismatch') : s === 'masalah' ? or(eq(t.users.hidden, true), sql`${t.users.status} <> 'active'`) : undefined)).orderBy(desc(t.users.onboardedAt)).limit(51).offset((hal - 1) * 50);
	return { q, s, hal, lanjut: rows.length > 50, rows: rows.slice(0, 50).map(({ u, li, lap }) => ({ id: u.id, nama: u.fullName, email: u.email, umur: umur(u.birthDate), status: u.status, hidden: u.hidden, match: u.nameMatch, li, lap, at: u.onboardedAt!, seen: u.lastSeenAt, role: u.role })) };
};
