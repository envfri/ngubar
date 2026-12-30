import { count, eq, and, isNotNull, isNull } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { namaPublik } from '#lib/shared/names.ts';
import type { LayoutServerLoad } from './$types';
export const load: LayoutServerLoad = async ({ locals }) => {
	const u = locals.user!, [[r], [n], [p], [f], [b], c] = await Promise.all([
		db.select({ n: count() }).from(t.reports).where(eq(t.reports.status, 'open')), db.select({ n: count() }).from(t.users).where(and(eq(t.users.nameMatch, 'mismatch'), isNotNull(t.users.onboardedAt))),
		db.select({ n: count() }).from(t.places).where(eq(t.places.status, 'pending')), db.select({ n: count() }).from(t.placePhotos).where(eq(t.placePhotos.status, 'pending')), db.select({ n: count() }).from(t.participants).where(and(eq(t.participants.safe, 'help'), isNull(t.participants.safeHandledAt))), getConfig()
	]);
	return { admin: { nama: namaPublik(u.fullName), role: u.role }, situs: c.site.name, antrean: { laporan: r.n + b.n, nama: n.n, tempat: p.n + f.n, foto: f.n } };
};
