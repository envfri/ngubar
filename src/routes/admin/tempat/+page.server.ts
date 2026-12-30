import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import { notify } from '#lib/server/notify.ts';
import { decidePhoto, tempatTerdekat } from '#lib/server/places.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 60), s = url.searchParams.get('saring') ?? (q ? 'semua' : 'usulan'), hal = Math.max(1, Number(url.searchParams.get('hal')) || 1);
	const w = and(s === 'usulan' ? eq(t.places.status, 'pending') : s === 'sahabat' ? eq(t.places.partner, true) : s === 'blokir' ? eq(t.places.status, 'blocked') : undefined, ...q.split(/\s+/).filter(Boolean).slice(0, 4).map((x) => or(ilike(t.places.name, `%${x}%`), ilike(t.places.area, `%${x}%`), ilike(t.places.city, `%${x}%`), ilike(t.places.address, `%${x}%`))));
	const [rows, [tot]] = await Promise.all([db.select({ p: t.places, oleh: t.users.fullName, n: sql<number>`(select count(*)::int from invitations i where i.place_id = ${t.places.id})` }).from(t.places).leftJoin(t.users, eq(t.users.id, t.places.suggestedBy)).where(w).orderBy(desc(t.places.createdAt), t.places.name).limit(51).offset((hal - 1) * 50), db.select({ n: count() }).from(t.places).where(eq(t.places.status, 'active'))]);
	const pf = s === 'foto' ? await db.select({ f: t.placePhotos, p: t.places }).from(t.placePhotos).innerJoin(t.places, eq(t.places.id, t.placePhotos.placeId)).where(eq(t.placePhotos.status, 'pending')).orderBy(t.placePhotos.id).limit(60) : [];
	const pu = await publicUsers(pf.flatMap((x) => (x.f.byId ? [x.f.byId] : [])));
	return { fotoBaru: pf.map((x) => ({ id: x.f.id, url: `/foto/${x.f.fileKey}`, tempat: x.p.id, kafe: x.p.name, area: x.p.area, oleh: x.f.byId ? (pu.get(x.f.byId)?.nama ?? null) : null })), q, s, hal, total: tot.n, lanjut: rows.length > 50, rows: rows.slice(0, 50).map(({ p, oleh, n }) => ({ id: p.id, name: p.name, address: p.address, area: p.area, city: p.city, lat: p.lat, lng: p.lng, status: p.status, partner: p.partner, source: p.source, oleh, n })) };
};
export const actions: Actions = {
	foto: async ({ request, locals }) => {
		const f = await request.formData(), ok = f.get('ok') === '1';
		return (await decidePhoto(locals.user!.id, Number(f.get('id')), ok)) ? { ok: ok ? 'Foto disetujui.' : 'Foto dihapus.' } : fail(400, { message: 'Foto itu sudah tidak ada.' });
	},
	ubah: async ({ request, locals }) => {
		const f = await request.formData(), id = String(f.get('id')), a = String(f.get('aksi')), [p] = /^[0-9a-f-]{36}$/.test(id) ? await db.select().from(t.places).where(eq(t.places.id, id)) : [];
		if (!p) return fail(400, { message: 'Tempat tidak ditemukan.' });
		const set = { setujui: { status: 'active' as const }, blokir: { status: 'blocked' as const, partner: false }, buka: { status: 'active' as const }, sahabat: { partner: !p.partner } }[a];
		if (!set) return fail(400, { message: 'Tindakan tidak dikenal.' });
		await db.update(t.places).set(set).where(eq(t.places.id, id));
		await audit(locals.user!.id, `tempat.${a}`, p.name, { id });
		if (a === 'setujui' && p.status === 'pending' && p.suggestedBy) await notify([p.suggestedBy], 'kafe', { url: `/buat?kafe=${id}`, vars: { kafe: p.name } });
		return { ok: `${p.name}: tersimpan.` };
	},
	tambah: async ({ request, locals }) => {
		const f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').trim(), lat = Number(s('lat').replace(',', '.')), lng = Number(s('lng').replace(',', '.'));
		if (s('name').length < 3 || !s('area') || !s('city') || !s('lat') || !s('lng') || Math.abs(lat) > 90 || Math.abs(lng) > 180 || Number.isNaN(lat + lng)) return fail(400, { message: 'Isi nama, kecamatan, kota, dan koordinat yang benar.' });
		await db.insert(t.places).values({ name: s('name').slice(0, 70), address: s('address').slice(0, 160), area: s('area').slice(0, 60), city: s('city').slice(0, 60), lat, lng, tz: (await tempatTerdekat({ lat, lng }))?.tz ?? 'WIB' });
		await audit(locals.user!.id, 'tempat.tambah', s('name'));
		return { ok: `${s('name')} ditambahkan.` };
	}
};
