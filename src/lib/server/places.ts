import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { audit } from './audit.ts';
import { db, t } from './db/index.ts';
import { notify } from './notify.ts';
import { deleteFile, saveImage } from './storage.ts';

/** Syarat SQL: kafe berada di dalam salah satu kota yang dibuka. */
export const openCity = (c: Config) =>
	sql`(${sql.join(c.map.cities.map((k) => sql`ST_DWithin(${t.places.geog}, ST_SetSRID(ST_MakePoint(${k.lng}, ${k.lat}), 4326)::geography, ${k.radiusKm * 1000})`), sql` or `)})`;
export const MAKS_FOTO = 6;
/** Alamat foto yang sudah disetujui, per kafe. */
export async function placePhotos(ids: string[]): Promise<Map<string, string[]>> {
	const m = new Map<string, string[]>();
	if (!ids.length) return m;
	const rows = await db.select().from(t.placePhotos).where(and(inArray(t.placePhotos.placeId, [...new Set(ids)]), eq(t.placePhotos.status, 'approved'))).orderBy(asc(t.placePhotos.id));
	for (const r of rows) m.set(r.placeId, [...(m.get(r.placeId) ?? []), `/foto/${r.fileKey}`]);
	return m;
}
export async function addPhoto(placeId: string, input: Buffer, byId: string, approved: boolean): Promise<{ ok: boolean; message: string }> {
	const [p] = await db.select().from(t.places).where(eq(t.places.id, placeId));
	if (!p || (!approved && p.status !== 'active')) return { ok: false, message: 'Kafe tidak ditemukan.' };
	const [{ n }] = await db.select({ n: count() }).from(t.placePhotos).where(and(eq(t.placePhotos.placeId, placeId), eq(t.placePhotos.status, 'approved')));
	if (n >= MAKS_FOTO) return { ok: false, message: `Kafe ini sudah punya ${MAKS_FOTO} foto.` };
	if (!approved) {
		const [{ m }] = await db.select({ m: count() }).from(t.placePhotos).where(and(eq(t.placePhotos.byId, byId), eq(t.placePhotos.status, 'pending')));
		if (m >= 5) return { ok: false, message: 'Kamu punya 5 foto yang masih ditinjau. Tunggu dulu, ya.' };
	}
	const fileKey = await saveImage('tempat', input, byId);
	await db.insert(t.placePhotos).values({ placeId, fileKey, byId, status: approved ? 'approved' : 'pending' });
	return { ok: true, message: approved ? 'Foto ditambahkan.' : 'Terima kasih! Fotomu tampil setelah diperiksa admin.' };
}
/** Setujui foto kiriman, atau hapus foto mana pun. */
export async function decidePhoto(adminId: string, id: number, ok: boolean): Promise<boolean> {
	const [r] = Number.isSafeInteger(id) ? await db.select({ f: t.placePhotos, p: t.places }).from(t.placePhotos).innerJoin(t.places, eq(t.places.id, t.placePhotos.placeId)).where(eq(t.placePhotos.id, id)) : [];
	if (!r) return false;
	if (ok) {
		await db.update(t.placePhotos).set({ status: 'approved' }).where(eq(t.placePhotos.id, id));
		if (r.f.status === 'pending' && r.f.byId) await notify([r.f.byId], 'foto-kafe', { url: `/buat?kafe=${r.p.id}`, vars: { kafe: r.p.name } });
	} else await deleteFile(r.f.fileKey);
	await audit(adminId, ok ? 'foto-kafe.setujui' : 'foto-kafe.hapus', r.p.name, { id: r.p.id });
	return true;
}
