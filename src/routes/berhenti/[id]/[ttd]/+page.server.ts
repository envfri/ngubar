import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { cekBerhenti } from '#lib/server/email.ts';
import type { Actions, PageServerLoad } from './$types';
const orang = async (id: string, ttd: string) => { const [u] = cekBerhenti(id, ttd) ? await db.select({ on: t.users.emailOn }).from(t.users).where(eq(t.users.id, id)) : []; if (!u) error(404, 'Tidak ditemukan'); return u; };
export const load: PageServerLoad = async ({ params }) => ({ nyala: (await orang(params.id, params.ttd)).on });
/** Lewat tombol, bukan langsung saat dibuka: pemindai tautan di aplikasi email sering membuka semua tautan sendiri. */
export const actions: Actions = {
	default: async ({ params, request }) => {
		await orang(params.id, params.ttd);
		await db.update(t.users).set({ emailOn: (await request.formData()).get('nyala') === '1' }).where(eq(t.users.id, params.id));
		return { ok: true };
	}
};
