import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import type { Zona } from '../shared/time.ts';
import { audit } from './audit.ts';
import { db, t } from './db/index.ts';
import { notify } from './notify.ts';
import { deleteFile, saveImage } from './storage.ts';

/** Syarat SQL: kafe berada di wilayah yang dibuka. */
export const openCity = (c: Config) => c.map.nationwide ? sql`true` :
	sql`(${sql.join(c.map.cities.map((k) => sql`ST_DWithin(${t.places.geog}, ST_SetSRID(ST_MakePoint(${k.lng}, ${k.lat}), 4326)::geography, ${k.radiusKm * 1000})`), sql` or `)})`;
/** Teks yang dicari. Indeks places_cari_trgm memakai rumus yang sama. */
export const TEKS_CARI = sql`(${t.places.name} || ' ' || ${t.places.area} || ' ' || ${t.places.city} || ' ' || ${t.places.address})`;
const titik = (p: { lat: number; lng: number }) => sql`ST_SetSRID(ST_MakePoint(${p.lng}, ${p.lat}), 4326)::geography`;
/** Kafe terdekat dari sebuah titik, untuk menebak kecamatan, kota, dan zona waktu tempat baru. */
export async function tempatTerdekat(p: { lat: number; lng: number }) {
	const [r] = await db.select({ area: t.places.area, city: t.places.city, tz: t.places.tz, m: sql<number>`ST_Distance(${t.places.geog}, ${titik(p)})` }).from(t.places).where(sql`${t.places.area} <> ''`).orderBy(sql`${t.places.geog} <-> ${titik(p)}`).limit(1);
	return r ?? null;
}
export type HasilKafe = { id: string; name: string; address: string; area: string; city: string; tz: Zona; partner: boolean; m: number };
/** Kafe sahabat didahulukan hanya bila dekat, supaya sahabat di kota lain tidak naik ke atas. */
export async function cariKafe(q: string, dari: { lat: number; lng: number }, c: Config): Promise<HasilKafe[]> {
	const p = titik(dari), kolom = { id: t.places.id, name: t.places.name, address: t.places.address, area: t.places.area, city: t.places.city, tz: t.places.tz, partner: t.places.partner, m: sql<number>`ST_Distance(${t.places.geog}, ${p})` };
	// Setiap kata harus ada di nama, area, kota, atau alamat. "kenangan tebet" menemukan Kopi Kenangan di Tebet.
	const kata = q.split(/\s+/).filter(Boolean).slice(0, 5).map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`), buka = and(eq(t.places.status, 'active'), openCity(c));
	if (!kata.length) {
		const r = await db.select(kolom).from(t.places).where(buka).orderBy(sql`${t.places.geog} <-> ${p}`).limit(150);
		const dekat = (x: HasilKafe) => Number(x.partner && x.m < SAHABAT_M);
		return r.sort((a, b) => dekat(b) - dekat(a) || a.m - b.m).slice(0, 25);
	}
	return db.select(kolom).from(t.places).where(and(buka, ...kata.map((w) => sql`${TEKS_CARI} ilike ${w}`)))
		.orderBy(sql`(${t.places.partner} and ST_DWithin(${t.places.geog}, ${p}, ${SAHABAT_M})) desc`, sql`(${t.places.name} ilike ${kata[0]}) desc`, sql`${t.places.geog} <-> ${p}`).limit(25);
}
const SAHABAT_M = 15000;
export type KotaInfo = { name: string; lat: number; lng: number; n: number };
let kotaSimpan: { k: string; at: number; v: Promise<KotaInfo[]> } | null = null;
/** Kota dan kabupaten yang punya kafe, terbanyak dulu. Disimpan 10 menit karena jarang berubah. */
export function daftarKota(c: Config): Promise<KotaInfo[]> {
	const k = JSON.stringify([c.map.nationwide, c.map.cities]);
	if (kotaSimpan?.k === k && Date.now() - kotaSimpan.at < 6e5) return kotaSimpan.v;
	const tengah = (x: typeof t.places.lat | typeof t.places.lng) => sql<number>`round((percentile_cont(0.5) within group (order by ${x}))::numeric, 4)::float8`;
	const v = db.select({ name: t.places.city, lat: tengah(t.places.lat), lng: tengah(t.places.lng), n: count() }).from(t.places).where(and(eq(t.places.status, 'active'), sql`${t.places.city} <> ''`, openCity(c))).groupBy(t.places.city).orderBy(sql`count(*) desc`, asc(t.places.city)).then((r) => r);
	kotaSimpan = { k, at: Date.now(), v };
	v.catch(() => { kotaSimpan = null; });
	return v;
}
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
