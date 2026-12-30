import { error, fail } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import { addPhoto, decidePhoto, MAKS_FOTO } from '#lib/server/places.ts';
import { ImageError } from '#lib/server/storage.ts';
import type { Actions, PageServerLoad } from './$types';
const get = async (id: string) => { const [p] = /^[0-9a-f-]{36}$/.test(id) ? await db.select().from(t.places).where(eq(t.places.id, id)) : []; if (!p) error(404, 'Tidak ditemukan'); return p; };
export const load: PageServerLoad = async ({ params }) => {
	const { geog: _g, ...p } = await get(params.id), f = await db.select().from(t.placePhotos).where(eq(t.placePhotos.placeId, p.id)).orderBy(asc(t.placePhotos.id));
	return { p, maks: MAKS_FOTO, foto: f.map((x) => ({ id: x.id, url: `/foto/${x.fileKey}`, status: x.status })) };
};
export const actions: Actions = {
	unggah: async ({ params, request, locals }) => {
		const p = await get(params.id), f = (await request.formData()).get('foto');
		if (!(f instanceof File) || !f.size) return fail(400, { message: 'Pilih foto dulu.' });
		try { const r = await addPhoto(p.id, Buffer.from(await f.arrayBuffer()), locals.user!.id, true); if (!r.ok) return fail(400, { message: r.message }); await audit(locals.user!.id, 'foto-kafe.unggah', p.name, { id: p.id }); return { ok: r.message }; }
		catch (e) { if (e instanceof ImageError) return fail(400, { message: e.message }); throw e; }
	},
	foto: async ({ request, locals }) => { const f = await request.formData(), ok = f.get('ok') === '1'; return (await decidePhoto(locals.user!.id, Number(f.get('id')), ok)) ? { ok: ok ? 'Foto disetujui.' : 'Foto dihapus.' } : fail(400, { message: 'Foto itu sudah tidak ada.' }); },
	data: async ({ params, request, locals }) => {
		const p = await get(params.id), f = await request.formData(), s = (k: string, n: number) => String(f.get(k) ?? '').trim().slice(0, n), v = { name: s('name', 70), address: s('address', 160), area: s('area', 60), city: s('city', 60) };
		if (v.name.length < 3 || !v.area || !v.city) return fail(400, { message: 'Isi nama, kecamatan, dan kota.' });
		await db.update(t.places).set(v).where(eq(t.places.id, p.id)); await audit(locals.user!.id, 'tempat.ubah', v.name, { id: p.id });
		return { ok: 'Data tersimpan.' };
	}
};
