import { json } from '@sveltejs/kit';
import { and, count, eq } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { cariKafe, placePhotos, tempatTerdekat } from '#lib/server/places.ts';
import { inOpenCity } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { activeNow } from '#lib/server/users.ts';
import { periksaPesan } from '#lib/shared/filter.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!allow(`kafe:${locals.user!.id}`, 120, 60)) return json({ kafe: [] }, { status: 429 });
	const c = await getConfig(), q = (url.searchParams.get('q') ?? '').trim().slice(0, 60), lat = Number(url.searchParams.get('lat')), lng = Number(url.searchParams.get('lng'));
	const ada = url.searchParams.has('lat') && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && Number.isFinite(lat) && Number.isFinite(lng);
	// "pusat": titiknya tengah kota pilihan, bukan posisi pengguna, jadi jaraknya tidak ditampilkan.
	const here = ada && !url.searchParams.has('pusat'), rows = await cariKafe(q, ada ? { lat, lng } : c.map.cities[0], c);
	const foto = await placePhotos(rows.map((r) => r.id));
	return json({ kafe: rows.map(({ m, ...r }) => ({ ...r, km: here ? m / 1000 : null, foto: foto.get(r.id)?.[0] ?? null })) });
};
export const POST: RequestHandler = async ({ request, locals }) => {
	const u = locals.user!, c = await getConfig(), act = activeNow(u);
	if (!act.ok) return json(act, { status: 403 });
	if (!c.map.allowSuggestions) return json({ ok: false, message: 'Usulan kafe sedang ditutup.' }, { status: 403 });
	const b = (await request.json().catch(() => ({}))) as Record<string, unknown>, name = String(b.name ?? '').trim(), address = String(b.address ?? '').trim(), lat = Number(b.lat), lng = Number(b.lng);
	if (name.length < 3 || name.length > 70 || !address || address.length > 160 || periksaPesan(name).length || !Number.isFinite(lat) || !Number.isFinite(lng)) return json({ ok: false, message: 'Isi nama, alamat, dan titik lokasinya.' }, { status: 400 });
	if (!inOpenCity({ lat, lng }, c)) return json({ ok: false, message: 'Lokasi ini di luar kota yang sudah dibuka.' }, { status: 400 });
	const [{ n }] = await db.select({ n: count() }).from(t.places).where(and(eq(t.places.suggestedBy, u.id), eq(t.places.status, 'pending')));
	if (n >= 5) return json({ ok: false, message: 'Kamu punya 5 usulan yang masih ditinjau. Tunggu dulu, ya.' }, { status: 400 });
	const near = await tempatTerdekat({ lat, lng });
	if (!near || near.m > 100000) return json({ ok: false, message: 'Titiknya jauh dari kota mana pun. Periksa lagi letaknya di peta.' }, { status: 400 });
	await db.insert(t.places).values({ name, address, lat, lng, area: near.area, city: near.city, tz: near.tz, source: 'usulan', status: 'pending', suggestedBy: u.id });
	return json({ ok: true, message: 'Terima kasih! Usulanmu kami periksa dulu.' });
};
