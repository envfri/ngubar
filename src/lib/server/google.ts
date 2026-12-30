import { eq, sql } from 'drizzle-orm';
import { wibDate } from '../shared/time.ts';
import { getConfig, secret } from './config.ts';
import { db, t } from './db/index.ts';

/*
 * Foto Google memakai Places UI Kit: satu-satunya produk Places yang boleh tampil di aplikasi dengan peta non-Google
 * (Maps Service Specific Terms, 16.1). Gambar tidak disimpan. Biaya per tampilan, 10.000 pertama tiap bulan gratis.
 */
const key = () => `google-foto:${wibDate(new Date()).slice(0, 7)}`;
export async function googleUsage(): Promise<number> {
	return (await db.select().from(t.counters).where(eq(t.counters.key, key())))[0]?.n ?? 0;
}
export async function googleReady(): Promise<boolean> {
	const c = (await getConfig()).map;
	return c.googlePhotos && !!(await secret('GOOGLE_MAPS_KEY')) && (await googleUsage()) < c.googleMonthlyLimit;
}
/** Pakai satu jatah. Atomik, jadi batasnya tidak terlewati walau banyak yang membuka bersamaan. */
export async function takeGoogle(): Promise<string | null> {
	const c = (await getConfig()).map, k = await secret('GOOGLE_MAPS_KEY');
	if (!c.googlePhotos || !k || c.googleMonthlyLimit < 1) return null;
	const r = await db.insert(t.counters).values({ key: key(), n: 1 })
		.onConflictDoUpdate({ target: t.counters.key, set: { n: sql`${t.counters.n} + 1` }, setWhere: sql`${t.counters.n} < ${c.googleMonthlyLimit}` }).returning();
	return r.length ? k : null;
}
