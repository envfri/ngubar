import { and, asc, count, eq, gt, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { db, t } from './db/index.ts';
import { joinBlocker, waktu } from './invitations.ts';
import { notify } from './notify.ts';
import { openCity } from './places.ts';
import { blockedIds, publicUsers } from './users.ts';

export const MAKS_AREA = 10;
export const kunci = (a: { area: string; city: string }) => `${a.area}|${a.city}`;
/** Kecamatan yang punya kafe di satu kota. */
export async function areaList(c: Config, city: string) {
	return db.select({ area: t.places.area, city: t.places.city, n: count() }).from(t.places)
		.where(and(eq(t.places.status, 'active'), eq(t.places.city, city), sql`${t.places.area} <> ''`, openCity(c))).groupBy(t.places.area, t.places.city).orderBy(asc(t.places.area));
}
export const myAreas = (userId: string) => db.select({ area: t.areaAlerts.area, city: t.areaAlerts.city }).from(t.areaAlerts).where(eq(t.areaAlerts.userId, userId)).orderBy(asc(t.areaAlerts.area));
export async function setAreas(userId: string, keys: string[], c: Config): Promise<boolean> {
	const uniq = [...new Set(keys)], all = new Map<string, { area: string; city: string }>();
	if (uniq.length > MAKS_AREA || uniq.some((k) => k.length > 130)) return false;
	for (const k of await myAreas(userId)) all.set(kunci(k), k);
	const cek = uniq.filter((k) => !all.has(k));
	if (cek.length) for (const r of await db.selectDistinct({ area: t.places.area, city: t.places.city }).from(t.places).where(and(eq(t.places.status, 'active'), openCity(c), inArray(t.places.city, cek.map((k) => k.slice(k.lastIndexOf('|') + 1)))))) all.set(kunci(r), r);
	if (uniq.some((k) => !all.has(k))) return false;
	await db.transaction(async (tx) => {
		await tx.delete(t.areaAlerts).where(eq(t.areaAlerts.userId, userId));
		if (uniq.length) await tx.insert(t.areaAlerts).values(uniq.map((k) => ({ userId, area: all.get(k)!.area, city: all.get(k)!.city })));
	});
	return true;
}

/** Kabari pelanggan area tentang ajakan baru, hanya yang memang bisa ikut, dan tidak lebih dari batas per hari. */
export async function alertAreas(c: Config) {
	// Tunggu sebentar supaya ajakan yang langsung dibatalkan tidak sempat dikabarkan.
	const baru = await db.update(t.invitations).set({ alertedAt: new Date() }).where(and(eq(t.invitations.status, 'open'), isNull(t.invitations.alertedAt), lt(t.invitations.createdAt, new Date(Date.now() - 20000)))).returning();
	if (!c.notify.areaAlerts) return;
	for (const i of baru) {
		if (i.startsAt <= new Date()) continue;
		const [x] = await db.select({ p: t.places, k: t.categories, h: t.users }).from(t.places).innerJoin(t.categories, eq(t.categories.id, i.categoryId)).innerJoin(t.users, eq(t.users.id, i.hostId)).where(eq(t.places.id, i.placeId));
		if (!x || x.h.hidden || x.k.status !== 'active') continue;
		const subs = (await db.select({ u: t.users }).from(t.areaAlerts).innerJoin(t.users, eq(t.users.id, t.areaAlerts.userId)).where(and(eq(t.areaAlerts.area, x.p.area), eq(t.areaAlerts.city, x.p.city)))).map((r) => r.u).filter((u) => u.id !== i.hostId);
		if (!subs.length) continue;
		const ids = subs.map((u) => u.id), [blok, sudah, ikut] = await Promise.all([
			blockedIds(i.hostId),
			db.select({ id: t.notifications.userId, n: count() }).from(t.notifications).where(and(inArray(t.notifications.userId, ids), eq(t.notifications.type, 'area'), gt(t.notifications.createdAt, new Date(Date.now() - 864e5)))).groupBy(t.notifications.userId),
			db.select({ id: t.participants.userId }).from(t.participants).where(eq(t.participants.invitationId, i.id))
		]);
		const to = ids.filter((id, n) => !blok.has(id) && !ikut.some((p) => p.id === id) && (sudah.find((s) => s.id === id)?.n ?? 0) < c.notify.areaPerDay && !joinBlocker(subs[n], i, x.k, c));
		const host = (await publicUsers([i.hostId])).get(i.hostId)!;
		await notify(to, 'area', { url: `/a/${i.code}`, vars: { area: x.p.area, orang: host.nama, kafe: x.p.name, waktu: waktu(i, x.p.tz) } });
	}
}
