import { fail } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async () => ({ k: await db.select().from(t.categories).orderBy(asc(t.categories.sort)) });
function baca(f: FormData) {
	const s = (k: string) => String(f.get(k) ?? '').trim(), num = (k: string, a: number, b: number) => (s(k) === '' ? null : Number.isInteger(Number(s(k))) && Number(s(k)) >= a && Number(s(k)) <= b ? Number(s(k)) : undefined), jam = (k: string) => (s(k) === '' ? null : /^([01]\d|2[0-3]):[0-5]\d$/.test(s(k)) ? s(k) : undefined);
	const v = { name: s('name').slice(0, 60), tagline: s('tagline').slice(0, 120), status: s('status') as 'active' | 'draft' | 'off', minAge: num('minAge', 18, 60), maxGuests: num('maxGuests', 1, 20), maxHours: num('maxHours', 1, 12), earliest: jam('earliest'), latest: jam('latest'), sort: Math.trunc(Number(s('sort')) || 0) };
	return v.name.length < 3 || !['active', 'draft', 'off'].includes(v.status) || v.minAge == null || Object.values(v).includes(undefined as never) ? null : (v as typeof v & { minAge: number; maxGuests: number | null; maxHours: number | null; earliest: string | null; latest: string | null });
}
export const actions: Actions = {
	simpan: async ({ request, locals }) => {
		const f = await request.formData(), id = String(f.get('id')), v = baca(f);
		if (!v) return fail(400, { message: 'Periksa isian. Usia minimal 18, jam ditulis 07:00.' });
		if (v.status !== 'active') { const lain = await db.select().from(t.categories).where(eq(t.categories.status, 'active')); if (!lain.some((k) => k.id !== id)) return fail(400, { message: 'Minimal satu kategori harus aktif.' }); }
		await db.update(t.categories).set(v).where(eq(t.categories.id, id));
		await audit(locals.user!.id, 'kategori.simpan', id, v);
		return { ok: `${v.name} tersimpan.` };
	},
	tambah: async ({ request, locals }) => {
		const f = await request.formData(), name = String(f.get('name') ?? '').trim().slice(0, 60), id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
		if (name.length < 3 || !id) return fail(400, { message: 'Isi nama kategori.' });
		const r = await db.insert(t.categories).values({ id, name, sort: 99 }).onConflictDoNothing().returning();
		if (!r.length) return fail(400, { message: 'Kategori dengan nama itu sudah ada.' });
		await audit(locals.user!.id, 'kategori.tambah', id);
		return { ok: `${name} ditambahkan sebagai draf.` };
	}
};
